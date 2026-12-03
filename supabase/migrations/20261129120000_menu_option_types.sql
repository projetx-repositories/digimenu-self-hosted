-- Classify each option group per dish. Existing groups remain chargeable by default.
ALTER TABLE public.menu_item_variant_groups
  ADD COLUMN option_type text NOT NULL DEFAULT 'supplement'
  CONSTRAINT menu_item_variant_groups_option_type_check
  CHECK (option_type IN ('composition', 'supplement'));

COMMENT ON COLUMN public.menu_item_variant_groups.option_type IS
  'composition is included in the dish base price; supplement adds its variant price.';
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
SET search_path = ''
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
      coalesce(sum(CASE WHEN coalesce(option_group.option_type, 'supplement') = 'supplement' THEN variant.price ELSE 0 END), 0),
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'variantId', variant.id,
            'name', variant.name,
            'price', CASE WHEN coalesce(option_group.option_type, 'supplement') = 'supplement' THEN variant.price ELSE 0 END
          ) ORDER BY link.display_order, variant.name
        ),
        '[]'::jsonb
      )
    INTO v_variant_count, v_variant_total, v_variant_snapshots
    FROM public.menu_item_variants link
    JOIN public.variants variant ON variant.id = link.variant_id
    LEFT JOIN public.menu_item_variant_groups option_group
      ON option_group.menu_item_id = link.menu_item_id
      AND option_group.category = variant.category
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
