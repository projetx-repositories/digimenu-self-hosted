-- Coupons are owned by one restaurant. Client quotes never expose the coupon table.
CREATE TABLE public.restaurant_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  code text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value integer NOT NULL CHECK (discount_value > 0),
  minimum_total integer NOT NULL DEFAULT 0 CHECK (minimum_total >= 0),
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_coupons_code_format CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$' AND code = upper(btrim(code))),
  CONSTRAINT restaurant_coupons_percent_limit CHECK (discount_type <> 'percent' OR discount_value <= 100),
  CONSTRAINT restaurant_coupons_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at),
  CONSTRAINT restaurant_coupons_usage_limit CHECK (max_uses IS NULL OR used_count <= max_uses),
  UNIQUE (restaurant_id, code),
  UNIQUE (id, restaurant_id)
);

CREATE INDEX restaurant_coupons_restaurant_idx ON public.restaurant_coupons (restaurant_id, created_at DESC);
ALTER TABLE public.restaurant_coupons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.restaurant_coupons FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.restaurant_coupons TO authenticated;
GRANT UPDATE (code, discount_type, discount_value, minimum_total, max_uses, starts_at, ends_at, is_active, updated_at)
  ON public.restaurant_coupons TO authenticated;

CREATE POLICY restaurant_coupons_owner_select ON public.restaurant_coupons FOR SELECT TO authenticated
  USING (public.can_manage_restaurant(restaurant_id));
CREATE POLICY restaurant_coupons_owner_insert ON public.restaurant_coupons FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_restaurant(restaurant_id) AND used_count = 0);
CREATE POLICY restaurant_coupons_owner_update ON public.restaurant_coupons FOR UPDATE TO authenticated
  USING (public.can_manage_restaurant(restaurant_id)) WITH CHECK (public.can_manage_restaurant(restaurant_id));
CREATE POLICY restaurant_coupons_owner_delete ON public.restaurant_coupons FOR DELETE TO authenticated
  USING (public.can_manage_restaurant(restaurant_id) AND used_count = 0);

ALTER TABLE public.orders
  ADD COLUMN subtotal integer CHECK (subtotal IS NULL OR subtotal >= 0),
  ADD COLUMN discount_amount integer NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  ADD COLUMN coupon_id uuid,
  ADD COLUMN coupon_code text;
ALTER TABLE public.orders ADD CONSTRAINT orders_coupon_restaurant_fk
  FOREIGN KEY (coupon_id, restaurant_id) REFERENCES public.restaurant_coupons(id, restaurant_id) ON DELETE SET NULL (coupon_id);
CREATE INDEX orders_coupon_id_idx ON public.orders(coupon_id) WHERE coupon_id IS NOT NULL;

CREATE TABLE public.coupon_redemptions (
  order_id uuid PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  coupon_id uuid NOT NULL,
  restaurant_id uuid NOT NULL,
  client_id uuid NOT NULL,
  discount_amount integer NOT NULL CHECK (discount_amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (coupon_id, restaurant_id) REFERENCES public.restaurant_coupons(id, restaurant_id) ON DELETE RESTRICT
);
CREATE INDEX coupon_redemptions_coupon_idx ON public.coupon_redemptions(coupon_id, created_at DESC);
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.coupon_redemptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.coupon_redemptions TO authenticated;
CREATE POLICY coupon_redemptions_owner_select ON public.coupon_redemptions FOR SELECT TO authenticated
  USING (public.can_manage_restaurant(restaurant_id));

-- Advisory quote for the client UI. Checkout validates again under a row lock.
CREATE FUNCTION public.quote_order_coupon(p_restaurant_id uuid, p_code text, p_subtotal integer)
RETURNS TABLE(discount_amount integer, final_total integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_coupon public.restaurant_coupons%ROWTYPE; v_discount integer;
BEGIN
  IF auth.uid() IS NULL OR p_restaurant_id IS NULL OR p_subtotal IS NULL OR p_subtotal <= 0
    OR NOT EXISTS (SELECT 1 FROM public.restaurants WHERE id = p_restaurant_id AND is_published) THEN
    RAISE EXCEPTION 'Coupon invalide';
  END IF;
  IF NOT public.check_rate_limit('coupon-quote:' || auth.uid()::text, 30, 15) THEN
    RAISE EXCEPTION 'Trop de tentatives de coupon';
  END IF;
  SELECT * INTO v_coupon FROM public.restaurant_coupons
  WHERE restaurant_id = p_restaurant_id AND code = upper(btrim(coalesce(p_code, '')))
    AND is_active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now())
    AND (max_uses IS NULL OR used_count < max_uses);
  IF NOT FOUND THEN RAISE EXCEPTION 'Coupon invalide ou expire'; END IF;
  IF p_subtotal < v_coupon.minimum_total THEN RAISE EXCEPTION 'Montant minimum du coupon non atteint'; END IF;
  v_discount := least(p_subtotal, CASE WHEN v_coupon.discount_type = 'percent'
    THEN (p_subtotal::bigint * v_coupon.discount_value / 100)::integer ELSE v_coupon.discount_value END);
  IF v_discount <= 0 THEN RAISE EXCEPTION 'Coupon sans reduction applicable'; END IF;
  RETURN QUERY SELECT v_discount, p_subtotal - v_discount;
END; $$;
REVOKE ALL ON FUNCTION public.quote_order_coupon(uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quote_order_coupon(uuid, text, integer) TO authenticated;

-- The existing atomic order function and the coupon update run in the same transaction.
-- Any coupon failure rolls the entire order back.
CREATE FUNCTION public.create_order_with_coupon_atomic(
  p_client_id uuid, p_customer_name text, p_customer_phone text,
  p_address text DEFAULT NULL, p_notes text DEFAULT NULL,
  p_delivery_method text DEFAULT 'pickup', p_table_id uuid DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb, p_coupon_code text DEFAULT NULL,
  p_expected_total integer DEFAULT NULL
)
RETURNS TABLE(order_id uuid, total integer, discount_amount integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_created uuid; v_order public.orders%ROWTYPE; v_coupon public.restaurant_coupons%ROWTYPE; v_discount integer;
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
  IF NOT FOUND OR NOT v_coupon.is_active OR (v_coupon.starts_at IS NOT NULL AND v_coupon.starts_at > now())
    OR (v_coupon.ends_at IS NOT NULL AND v_coupon.ends_at <= now())
    OR (v_coupon.max_uses IS NOT NULL AND v_coupon.used_count >= v_coupon.max_uses) THEN
    RAISE EXCEPTION 'Coupon invalide ou expire';
  END IF;
  IF v_order.total < v_coupon.minimum_total THEN RAISE EXCEPTION 'Montant minimum du coupon non atteint'; END IF;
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
  INSERT INTO public.coupon_redemptions(order_id, coupon_id, restaurant_id, client_id, discount_amount)
  VALUES (v_created, v_coupon.id, v_order.restaurant_id, p_client_id, v_discount);
  RETURN QUERY SELECT v_created, v_order.total - v_discount, v_discount;
END; $$;
REVOKE ALL ON FUNCTION public.create_order_with_coupon_atomic(uuid, text, text, text, text, text, uuid, jsonb, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_with_coupon_atomic(uuid, text, text, text, text, text, uuid, jsonb, text, integer) TO authenticated;
