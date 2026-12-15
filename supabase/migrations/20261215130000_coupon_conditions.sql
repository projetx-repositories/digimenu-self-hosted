-- Extra coupon rules. Empty eligibility lists mean every menu item qualifies.
ALTER TABLE public.restaurant_coupons
  ADD COLUMN max_uses_per_customer integer CHECK (max_uses_per_customer IS NULL OR max_uses_per_customer > 0),
  ADD COLUMN allowed_delivery_methods text[] NOT NULL DEFAULT ARRAY['pickup', 'delivery', 'dine_in']::text[]
    CHECK (cardinality(allowed_delivery_methods) > 0 AND allowed_delivery_methods <@ ARRAY['pickup', 'delivery', 'dine_in']::text[]),
  ADD COLUMN eligible_menu_item_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  ADD COLUMN eligible_category_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  ADD COLUMN valid_weekdays smallint[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6,7]::smallint[]
    CHECK (cardinality(valid_weekdays) > 0 AND valid_weekdays <@ ARRAY[1,2,3,4,5,6,7]::smallint[]),
  ADD COLUMN daily_start_time time,
  ADD COLUMN daily_end_time time,
  ADD COLUMN time_zone text NOT NULL DEFAULT 'Africa/Brazzaville',
  ADD CONSTRAINT restaurant_coupons_daily_window CHECK (
    (daily_start_time IS NULL AND daily_end_time IS NULL)
    OR (daily_start_time IS NOT NULL AND daily_end_time IS NOT NULL AND daily_start_time < daily_end_time)
  );

ALTER TABLE public.coupon_redemptions ADD COLUMN customer_phone text;
UPDATE public.coupon_redemptions redemption SET customer_phone = orders.customer_phone
FROM public.orders orders WHERE orders.id = redemption.order_id;
ALTER TABLE public.coupon_redemptions ALTER COLUMN customer_phone SET NOT NULL;
CREATE INDEX coupon_redemptions_customer_idx ON public.coupon_redemptions(coupon_id, customer_phone);
CREATE INDEX coupon_redemptions_device_idx ON public.coupon_redemptions(coupon_id, client_id);

CREATE FUNCTION public.validate_coupon_catalog_scope()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM unnest(NEW.eligible_menu_item_ids) AS requested(id)
    LEFT JOIN public.menu_items item ON item.id = requested.id AND item.restaurant_id = NEW.restaurant_id
    WHERE item.id IS NULL
  ) OR EXISTS (
    SELECT 1 FROM unnest(NEW.eligible_category_ids) AS requested(id)
    LEFT JOIN public.categories category ON category.id = requested.id AND category.restaurant_id = NEW.restaurant_id
    WHERE category.id IS NULL
  ) THEN
    RAISE EXCEPTION 'Produit ou categorie hors de ce restaurant';
  END IF;
  -- PostgreSQL raises an error for an unknown IANA time zone.
  PERFORM timezone(NEW.time_zone, now());
  RETURN NEW;
END; $$;
CREATE TRIGGER validate_coupon_catalog_scope_before_write
BEFORE INSERT OR UPDATE OF restaurant_id, eligible_menu_item_ids, eligible_category_ids, time_zone
ON public.restaurant_coupons FOR EACH ROW EXECUTE FUNCTION public.validate_coupon_catalog_scope();

REVOKE ALL ON FUNCTION public.validate_coupon_catalog_scope() FROM PUBLIC, anon, authenticated;
GRANT UPDATE (max_uses_per_customer, allowed_delivery_methods, eligible_menu_item_ids,
  eligible_category_ids, valid_weekdays, daily_start_time, daily_end_time, time_zone)
  ON public.restaurant_coupons TO authenticated;

-- This helper is callable only by privileged functions. It checks the anonymous
-- device identity and the declared phone because customers do not have accounts.
CREATE FUNCTION public.assert_coupon_applicable(
  p_coupon public.restaurant_coupons, p_subtotal integer, p_delivery_method text,
  p_customer_phone text, p_menu_item_ids uuid[]
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_local timestamp;
BEGIN
  IF auth.uid() IS NULL OR p_coupon.id IS NULL OR p_subtotal IS NULL OR p_subtotal <= 0 THEN
    RAISE EXCEPTION 'Coupon invalide';
  END IF;
  IF NOT p_coupon.is_active OR (p_coupon.starts_at IS NOT NULL AND p_coupon.starts_at > now())
    OR (p_coupon.ends_at IS NOT NULL AND p_coupon.ends_at <= now())
    OR (p_coupon.max_uses IS NOT NULL AND p_coupon.used_count >= p_coupon.max_uses) THEN
    RAISE EXCEPTION 'Coupon invalide ou expire';
  END IF;
  IF p_subtotal < p_coupon.minimum_total THEN
    RAISE EXCEPTION 'Montant minimum du coupon non atteint';
  END IF;
  IF p_delivery_method IS NULL OR NOT (p_delivery_method = ANY(p_coupon.allowed_delivery_methods)) THEN
    RAISE EXCEPTION 'Coupon indisponible pour ce mode de commande';
  END IF;
  v_local := now() AT TIME ZONE p_coupon.time_zone;
  IF NOT (extract(isodow FROM v_local)::smallint = ANY(p_coupon.valid_weekdays))
    OR (p_coupon.daily_start_time IS NOT NULL AND
      (v_local::time < p_coupon.daily_start_time OR v_local::time >= p_coupon.daily_end_time)) THEN
    RAISE EXCEPTION 'Coupon indisponible a cette heure';
  END IF;
  IF p_coupon.max_uses_per_customer IS NOT NULL AND (
    SELECT count(*) FROM public.coupon_redemptions redemption
    WHERE redemption.coupon_id = p_coupon.id
      AND (redemption.client_id = auth.uid() OR redemption.customer_phone = p_customer_phone)
  ) >= p_coupon.max_uses_per_customer THEN
    RAISE EXCEPTION 'Limite du coupon atteinte pour ce client';
  END IF;
  IF (cardinality(p_coupon.eligible_menu_item_ids) > 0 OR cardinality(p_coupon.eligible_category_ids) > 0)
    AND NOT EXISTS (
      SELECT 1 FROM public.menu_items item
      WHERE item.restaurant_id = p_coupon.restaurant_id AND item.is_available = true
        AND item.id = ANY(coalesce(p_menu_item_ids, '{}'::uuid[]))
        AND (item.id = ANY(p_coupon.eligible_menu_item_ids)
          OR item.category_id = ANY(p_coupon.eligible_category_ids))
    ) THEN
    RAISE EXCEPTION 'Panier non eligible au coupon';
  END IF;
END; $$;
REVOKE ALL ON FUNCTION public.assert_coupon_applicable(public.restaurant_coupons, integer, text, text, uuid[]) FROM PUBLIC, anon, authenticated;

DROP FUNCTION public.quote_order_coupon(uuid, text, integer);
CREATE FUNCTION public.quote_order_coupon(
  p_restaurant_id uuid, p_code text, p_subtotal integer, p_delivery_method text,
  p_customer_phone text, p_menu_item_ids uuid[]
)
RETURNS TABLE(discount_amount integer, final_total integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_coupon public.restaurant_coupons%ROWTYPE; v_discount integer; v_phone text := btrim(coalesce(p_customer_phone, ''));
BEGIN
  IF auth.uid() IS NULL OR p_restaurant_id IS NULL OR p_subtotal IS NULL OR p_subtotal <= 0
    OR NOT EXISTS (SELECT 1 FROM public.restaurants WHERE id = p_restaurant_id AND is_published) THEN
    RAISE EXCEPTION 'Coupon invalide';
  END IF;
  IF NOT public.validate_customer_phone(v_phone, p_restaurant_id) THEN
    RAISE EXCEPTION 'Numero de telephone invalide';
  END IF;
  IF NOT public.check_rate_limit('coupon-quote:' || auth.uid()::text, 30, 15) THEN
    RAISE EXCEPTION 'Trop de tentatives de coupon';
  END IF;
  SELECT * INTO v_coupon FROM public.restaurant_coupons
  WHERE restaurant_id = p_restaurant_id AND code = upper(btrim(coalesce(p_code, '')));
  PERFORM public.assert_coupon_applicable(v_coupon, p_subtotal, p_delivery_method, v_phone, p_menu_item_ids);
  v_discount := least(p_subtotal, CASE WHEN v_coupon.discount_type = 'percent'
    THEN (p_subtotal::bigint * v_coupon.discount_value / 100)::integer ELSE v_coupon.discount_value END);
  IF v_discount <= 0 THEN RAISE EXCEPTION 'Coupon sans reduction applicable'; END IF;
  RETURN QUERY SELECT v_discount, p_subtotal - v_discount;
END; $$;
REVOKE ALL ON FUNCTION public.quote_order_coupon(uuid, text, integer, text, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quote_order_coupon(uuid, text, integer, text, text, uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_order_with_coupon_atomic(
  p_client_id uuid, p_customer_name text, p_customer_phone text,
  p_address text DEFAULT NULL, p_notes text DEFAULT NULL,
  p_delivery_method text DEFAULT 'pickup', p_table_id uuid DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb, p_coupon_code text DEFAULT NULL,
  p_expected_total integer DEFAULT NULL
)
RETURNS TABLE(order_id uuid, total integer, discount_amount integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_created uuid; v_order public.orders%ROWTYPE; v_coupon public.restaurant_coupons%ROWTYPE;
  v_discount integer; v_item_ids uuid[];
BEGIN
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_client_id THEN
    RAISE EXCEPTION 'Identite client invalide';
  END IF;
  SELECT created.order_id INTO v_created FROM public.create_order_atomic(
    p_client_id, p_customer_name, p_customer_phone, p_address, p_notes,
    p_delivery_method, p_table_id, p_items
  ) AS created;
  SELECT * INTO v_order FROM public.orders WHERE id = v_created FOR UPDATE;
  IF v_order.id IS NULL OR v_order.client_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Commande introuvable';
  END IF;
  IF nullif(btrim(coalesce(p_coupon_code, '')), '') IS NULL THEN
    RETURN QUERY SELECT v_created, v_order.total, 0;
    RETURN;
  END IF;
  SELECT * INTO v_coupon FROM public.restaurant_coupons
  WHERE restaurant_id = v_order.restaurant_id AND code = upper(btrim(p_coupon_code)) FOR UPDATE;
  SELECT array_agg(DISTINCT item.menu_item_id) INTO v_item_ids
  FROM public.order_items item WHERE item.order_id = v_created AND item.menu_item_id IS NOT NULL;
  PERFORM public.assert_coupon_applicable(
    v_coupon, v_order.total, v_order.delivery_method, v_order.customer_phone, v_item_ids
  );
  v_discount := least(v_order.total, CASE WHEN v_coupon.discount_type = 'percent'
    THEN (v_order.total::bigint * v_coupon.discount_value / 100)::integer ELSE v_coupon.discount_value END);
  IF v_discount <= 0 THEN RAISE EXCEPTION 'Coupon sans reduction applicable'; END IF;
  IF p_expected_total IS NOT NULL AND p_expected_total <> v_order.total - v_discount THEN
    RAISE EXCEPTION 'Coupon modifie depuis la verification';
  END IF;
  UPDATE public.restaurant_coupons SET used_count = used_count + 1, updated_at = now() WHERE id = v_coupon.id;
  UPDATE public.orders SET subtotal = v_order.total, discount_amount = v_discount,
    coupon_id = v_coupon.id, coupon_code = v_coupon.code, total = v_order.total - v_discount
  WHERE id = v_created;
  INSERT INTO public.coupon_redemptions(order_id, coupon_id, restaurant_id, client_id, customer_phone, discount_amount)
  VALUES (v_created, v_coupon.id, v_order.restaurant_id, p_client_id, v_order.customer_phone, v_discount);
  RETURN QUERY SELECT v_created, v_order.total - v_discount, v_discount;
END; $$;
-- Grants for this unchanged signature were set by the first coupon migration.
