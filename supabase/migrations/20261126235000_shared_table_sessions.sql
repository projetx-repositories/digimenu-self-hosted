-- One shared bill per table visit. Individual orders remain independent.
CREATE TABLE public.table_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE RESTRICT,
  table_id uuid NOT NULL REFERENCES public.tables(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'expired', 'paid')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '2 hours'),
  paid_at timestamptz,
  settled_total bigint,
  CONSTRAINT table_sessions_expiry_check CHECK (expires_at > opened_at),
  CONSTRAINT table_sessions_paid_check CHECK ((status = 'paid') = (paid_at IS NOT NULL)),
  CONSTRAINT table_sessions_settled_total_check CHECK (settled_total IS NULL OR settled_total >= 0)
);

CREATE UNIQUE INDEX table_sessions_one_open_per_table
ON public.table_sessions(table_id) WHERE status = 'open';
CREATE INDEX table_sessions_restaurant_recent
ON public.table_sessions(restaurant_id, opened_at DESC);

ALTER TABLE public.orders
  ADD COLUMN table_session_id uuid REFERENCES public.table_sessions(id) ON DELETE RESTRICT;
CREATE INDEX orders_table_session_id_idx ON public.orders(table_session_id)
  WHERE table_session_id IS NOT NULL;

ALTER TABLE public.table_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY table_sessions_staff_read ON public.table_sessions
  FOR SELECT TO authenticated
  USING (public.is_restaurant_member(restaurant_id));

-- Clients cannot open, close or settle a session through the Data API.
REVOKE ALL ON public.table_sessions FROM anon, authenticated;
GRANT SELECT ON public.table_sessions TO authenticated;

-- Recalculate from the accepted orders, never from a client-supplied total.
CREATE VIEW public.table_session_bills WITH (security_invoker = true) AS
SELECT s.id AS session_id, s.restaurant_id, s.table_id, s.status,
       s.opened_at, s.expires_at, s.paid_at,
       count(o.id) FILTER (WHERE o.status <> 'cancelled') AS order_count,
       coalesce(s.settled_total, sum(o.total) FILTER (WHERE o.status <> 'cancelled'), 0)::bigint AS total
FROM public.table_sessions s
LEFT JOIN public.orders o ON o.table_session_id = s.id
GROUP BY s.id;
REVOKE ALL ON public.table_session_bills FROM anon, authenticated;
GRANT SELECT ON public.table_session_bills TO authenticated;

CREATE OR REPLACE FUNCTION public.settle_table_session(p_session_id uuid)
RETURNS public.table_sessions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_session public.table_sessions;
BEGIN
  -- Lock the table first, matching create_order_atomic's lock order.
  PERFORM 1 FROM public.tables t
  JOIN public.table_sessions s ON s.table_id = t.id
  WHERE s.id = p_session_id FOR UPDATE OF t;
  SELECT * INTO v_session FROM public.table_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND OR NOT public.is_restaurant_member(v_session.restaurant_id) THEN
    RAISE EXCEPTION 'Session de table introuvable';
  END IF;
  IF v_session.status = 'paid' THEN
    RETURN v_session;
  END IF;
  UPDATE public.table_sessions
  SET status = 'paid', paid_at = now(),
      settled_total = (SELECT coalesce(sum(total), 0) FROM public.orders
                       WHERE table_session_id = p_session_id AND status <> 'cancelled')
  WHERE id = p_session_id RETURNING * INTO v_session;
  RETURN v_session;
END;
$$;
REVOKE ALL ON FUNCTION public.settle_table_session(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.settle_table_session(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.protect_paid_table_bill()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.table_sessions s
    WHERE s.id = OLD.table_session_id AND s.status = 'paid'
  ) THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Commande d une addition encaissée non supprimable';
    END IF;
    IF NEW.total IS DISTINCT FROM OLD.total
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.table_session_id IS DISTINCT FROM OLD.table_session_id THEN
      RAISE EXCEPTION 'Addition déjà encaissée';
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
CREATE TRIGGER protect_paid_table_bill_before_change
BEFORE UPDATE OR DELETE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.protect_paid_table_bill();

CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_client_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_address text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_delivery_method text DEFAULT 'pickup',
  p_table_id uuid DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS TABLE(order_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth_user_id uuid := auth.uid();
  v_restaurant_id uuid;
  v_item_restaurant_id uuid;
  v_order_id uuid;
  v_order_total bigint := 0;
  v_item jsonb;
  v_prepared_items jsonb := '[]'::jsonb;
  v_prepared_item jsonb;
  v_menu_item record;
  v_menu_item_id uuid;
  v_quantity integer;
  v_variant_id uuid;
  v_variant_id_text text;
  v_variant_ids uuid[];
  v_variant_count integer;
  v_variant_total bigint;
  v_variant_snapshots jsonb;
  v_table_number text;
  v_table_session_id uuid;
  v_clean_name text := btrim(public.sanitize_input_enhanced(coalesce(p_customer_name, '')));
  v_clean_address text := btrim(public.sanitize_input_enhanced(coalesce(p_address, '')));
  v_clean_notes text := btrim(public.sanitize_input_enhanced(coalesce(p_notes, '')));
  v_phone text := btrim(coalesce(p_customer_phone, ''));
BEGIN
  IF v_auth_user_id IS NULL OR p_client_id IS DISTINCT FROM v_auth_user_id THEN
    RAISE EXCEPTION 'Identite client invalide';
  END IF;

  IF length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Le nom doit contenir au moins 2 caracteres';
  END IF;

  IF NOT public.validate_congo_phone_strict(v_phone) THEN
    RAISE EXCEPTION 'Format de numero Congo invalide. Utilisez uniquement le format +242061234567';
  END IF;

  IF p_delivery_method NOT IN ('pickup', 'delivery', 'dine_in') THEN
    RAISE EXCEPTION 'Mode de livraison invalide';
  END IF;

  IF p_delivery_method = 'delivery' AND length(v_clean_address) < 10 THEN
    RAISE EXCEPTION 'Adresse requise pour la livraison (minimum 10 caracteres)';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Le panier ne peut pas etre vide';
  END IF;

  IF jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'Le panier contient trop de lignes';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'Article de commande invalide';
    END IF;

    BEGIN
      v_menu_item_id := (v_item ->> 'menu_item_id')::uuid;
      v_quantity := (v_item ->> 'quantity')::integer;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RAISE EXCEPTION 'Article ou quantite invalide';
    END;

    IF v_quantity IS NULL OR v_quantity < 1 OR v_quantity > 100 THEN
      RAISE EXCEPTION 'Quantite invalide detectee dans le panier';
    END IF;

    SELECT id, restaurant_id, name, price
    INTO v_menu_item
    FROM public.menu_items
    WHERE id = v_menu_item_id AND is_available = true;

    IF NOT FOUND OR v_menu_item.restaurant_id IS NULL THEN
      RAISE EXCEPTION 'Article indisponible ou introuvable';
    END IF;

    v_item_restaurant_id := v_menu_item.restaurant_id;
    IF v_restaurant_id IS NULL THEN
      v_restaurant_id := v_item_restaurant_id;
    ELSIF v_restaurant_id IS DISTINCT FROM v_item_restaurant_id THEN
      RAISE EXCEPTION 'Tous les articles doivent appartenir au meme restaurant';
    END IF;

    IF jsonb_typeof(coalesce(v_item -> 'variant_ids', '[]'::jsonb)) <> 'array' THEN
      RAISE EXCEPTION 'Variantes invalides pour cet article';
    END IF;

    v_variant_ids := ARRAY[]::uuid[];
    FOR v_variant_id_text IN
      SELECT jsonb_array_elements_text(coalesce(v_item -> 'variant_ids', '[]'::jsonb))
    LOOP
      BEGIN
        v_variant_id := v_variant_id_text::uuid;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Variantes invalides pour cet article';
      END;

      IF v_variant_id = ANY(v_variant_ids) THEN
        RAISE EXCEPTION 'Variantes en double detectees';
      END IF;
      v_variant_ids := array_append(v_variant_ids, v_variant_id);
    END LOOP;

    IF EXISTS (
      SELECT 1
      FROM public.menu_item_variants required_link
      WHERE required_link.menu_item_id = v_menu_item_id
        AND required_link.is_required
        AND NOT (required_link.variant_id = ANY(v_variant_ids))
    ) THEN
      RAISE EXCEPTION 'Variantes obligatoires manquantes';
    END IF;

    SELECT
      count(*)::integer,
      coalesce(sum(variant.price), 0),
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'variantId', variant.id,
            'name', variant.name,
            'price', variant.price
          ) ORDER BY link.display_order, variant.name
        ),
        '[]'::jsonb
      )
    INTO v_variant_count, v_variant_total, v_variant_snapshots
    FROM public.menu_item_variants link
    JOIN public.variants variant ON variant.id = link.variant_id
    WHERE link.menu_item_id = v_menu_item_id
      AND variant.restaurant_id = v_restaurant_id
      AND variant.id = ANY(v_variant_ids);

    IF v_variant_count <> coalesce(array_length(v_variant_ids, 1), 0) THEN
      RAISE EXCEPTION 'Variantes invalides pour cet article';
    END IF;

    v_order_total := v_order_total + ((v_menu_item.price + v_variant_total) * v_quantity);
    IF v_order_total > 2147483647 THEN
      RAISE EXCEPTION 'Total de commande invalide';
    END IF;

    v_prepared_item := jsonb_build_object(
      'menu_item_id', v_menu_item.id,
      'menu_item_name', v_menu_item.name,
      'price', v_menu_item.price,
      'quantity', v_quantity,
      'selected_variants', v_variant_snapshots
    );
    v_prepared_items := v_prepared_items || jsonb_build_array(v_prepared_item);
  END LOOP;

  IF v_restaurant_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.restaurants
    WHERE id = v_restaurant_id AND is_published = true
  ) THEN
    RAISE EXCEPTION 'Restaurant indisponible';
  END IF;

  IF p_delivery_method = 'dine_in' THEN
    SELECT number INTO v_table_number
    FROM public.tables
    WHERE id = p_table_id
      AND restaurant_id = v_restaurant_id
      AND is_active = true
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Table invalide ou inactive';
    END IF;

    UPDATE public.table_sessions
    SET status = 'expired'
    WHERE table_id = p_table_id AND status = 'open' AND expires_at <= now();

    SELECT id INTO v_table_session_id FROM public.table_sessions
    WHERE table_id = p_table_id AND status = 'open' AND expires_at > now()
    FOR UPDATE;

    IF v_table_session_id IS NULL THEN
      INSERT INTO public.table_sessions(restaurant_id, table_id)
      VALUES (v_restaurant_id, p_table_id)
      RETURNING id INTO v_table_session_id;
    END IF;
  END IF;

  IF v_order_total <= 0 THEN
    RAISE EXCEPTION 'Total de commande invalide';
  END IF;

  INSERT INTO public.orders (
    restaurant_id, client_id, customer_name, customer_phone, address,
    notes, total, delivery_method, table_number, table_session_id, status
  )
  VALUES (
    v_restaurant_id,
    v_auth_user_id,
    v_clean_name,
    v_phone,
    CASE WHEN p_delivery_method = 'delivery' THEN v_clean_address ELSE NULL END,
    nullif(v_clean_notes, ''),
    v_order_total::integer,
    p_delivery_method,
    v_table_number,
    v_table_session_id,
    'pending'
  )
  RETURNING id INTO v_order_id;

  FOR v_prepared_item IN SELECT value FROM jsonb_array_elements(v_prepared_items)
  LOOP
    INSERT INTO public.order_items (
      order_id, menu_item_id, menu_item_name, price, quantity, selected_variants
    )
    VALUES (
      v_order_id,
      (v_prepared_item ->> 'menu_item_id')::uuid,
      v_prepared_item ->> 'menu_item_name',
      (v_prepared_item ->> 'price')::integer,
      (v_prepared_item ->> 'quantity')::integer,
      v_prepared_item -> 'selected_variants'
    );
  END LOOP;

  PERFORM public.log_security_event(
    'order_created',
    jsonb_build_object('order_id', v_order_id, 'total', v_order_total),
    'INFO',
    v_restaurant_id
  );

  RETURN QUERY SELECT v_order_id;
END;
$$;


COMMENT ON FUNCTION public.create_order_atomic(uuid, text, text, text, text, text, uuid, jsonb) IS 'Attaches individual dine-in orders to one expiring shared table bill.';
