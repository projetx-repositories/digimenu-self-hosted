-- Self-hosted readiness migration:
-- 1. Native multi-tenant Supabase Storage bucket ('restaurant-media') with strict RLS
-- 2. Public read policy on 'theme-previews' objects
-- 3. International E.164 phone validation by default with optional per-restaurant regex override

-- Helper: safely parse a UUID without raising 22P02 on malformed paths
CREATE OR REPLACE FUNCTION public.try_parse_uuid(input_text text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  IF input_text IS NULL OR btrim(input_text) = '' THEN
    RETURN NULL;
  END IF;
  RETURN btrim(input_text)::uuid;
EXCEPTION WHEN invalid_text_representation THEN
  RETURN NULL;
END;
$$;

-- 1. Storage bucket for restaurant dishes & logos (replaces mandatory Cloudinary SaaS)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'restaurant-media',
  'restaurant-media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS restaurant_media_public_read ON storage.objects;
CREATE POLICY restaurant_media_public_read ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'restaurant-media');

DROP POLICY IF EXISTS restaurant_media_member_insert ON storage.objects;
CREATE POLICY restaurant_media_member_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'restaurant-media'
  AND coalesce((SELECT auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  AND public.try_parse_uuid((storage.foldername(name))[1]) IS NOT NULL
  AND public.is_restaurant_member(public.try_parse_uuid((storage.foldername(name))[1]))
);

DROP POLICY IF EXISTS restaurant_media_member_update ON storage.objects;
CREATE POLICY restaurant_media_member_update ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'restaurant-media'
  AND coalesce((SELECT auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  AND public.try_parse_uuid((storage.foldername(name))[1]) IS NOT NULL
  AND public.is_restaurant_member(public.try_parse_uuid((storage.foldername(name))[1]))
)
WITH CHECK (
  bucket_id = 'restaurant-media'
  AND coalesce((SELECT auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  AND public.try_parse_uuid((storage.foldername(name))[1]) IS NOT NULL
  AND public.is_restaurant_member(public.try_parse_uuid((storage.foldername(name))[1]))
);

DROP POLICY IF EXISTS restaurant_media_member_delete ON storage.objects;
CREATE POLICY restaurant_media_member_delete ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'restaurant-media'
  AND coalesce((SELECT auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  AND public.try_parse_uuid((storage.foldername(name))[1]) IS NOT NULL
  AND public.is_restaurant_member(public.try_parse_uuid((storage.foldername(name))[1]))
);

-- Ensure public read access on theme-previews bucket objects for storefront/admin previews
DROP POLICY IF EXISTS theme_previews_public_read ON storage.objects;
CREATE POLICY theme_previews_public_read ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'theme-previews');

-- 2. Configurable E.164 international phone validation with optional restaurant-specific regex
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS phone_regex text;

ALTER TABLE public.restaurants
  DROP CONSTRAINT IF EXISTS restaurants_phone_regex_length_check;
ALTER TABLE public.restaurants
  ADD CONSTRAINT restaurants_phone_regex_length_check
  CHECK (phone_regex IS NULL OR char_length(btrim(phone_regex)) BETWEEN 2 AND 120);

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_phone_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_phone_check
  CHECK (customer_phone ~ '^\+[1-9][0-9]{7,14}$');

CREATE OR REPLACE FUNCTION public.validate_customer_phone(
  phone_number text,
  target_restaurant_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_clean text := btrim(coalesce(phone_number, ''));
  v_custom_regex text;
BEGIN
  IF v_clean !~ '^\+[1-9][0-9]{7,14}$' THEN
    RETURN false;
  END IF;

  IF target_restaurant_id IS NOT NULL THEN
    SELECT phone_regex INTO v_custom_regex
    FROM public.restaurants
    WHERE id = target_restaurant_id;

    IF v_custom_regex IS NOT NULL AND btrim(v_custom_regex) <> '' THEN
      BEGIN
        RETURN v_clean ~ v_custom_regex;
      EXCEPTION WHEN invalid_regular_expression THEN
        RETURN true;
      END;
    END IF;
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.try_parse_uuid(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.try_parse_uuid(text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.validate_customer_phone(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_customer_phone(text, uuid) TO anon, authenticated, service_role;

-- Update create_order_atomic to validate international E.164 (and per-restaurant phone_regex if configured)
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

  IF NOT public.validate_customer_phone(v_phone, NULL) THEN
    RAISE EXCEPTION 'Format de numero de telephone international invalide (ex: +242061234567)';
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

  IF NOT public.validate_customer_phone(v_phone, v_restaurant_id) THEN
    RAISE EXCEPTION 'Numero de telephone non conforme au format requis par cet etablissement';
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

REVOKE ALL ON FUNCTION public.create_order_atomic(uuid, text, text, text, text, text, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(uuid, text, text, text, text, text, uuid, jsonb) TO authenticated;

-- 3. Server-side Platform Policy (controls public restaurant onboarding without breaking GoTrue anonymous customer sessions)
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  deployment_mode text NOT NULL DEFAULT 'multi' CHECK (deployment_mode IN ('single', 'multi')),
  allow_public_restaurant_signup boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (id, deployment_mode, allow_public_restaurant_signup)
VALUES (1, 'multi', true)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS platform_settings_public_read ON public.platform_settings;
CREATE POLICY platform_settings_public_read ON public.platform_settings
FOR SELECT TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS platform_settings_super_admin_update ON public.platform_settings;
CREATE POLICY platform_settings_super_admin_update ON public.platform_settings
FOR UPDATE TO authenticated
USING (public.is_legacy_super_admin())
WITH CHECK (public.is_legacy_super_admin());

GRANT SELECT ON public.platform_settings TO anon, authenticated;
GRANT UPDATE ON public.platform_settings TO authenticated;

CREATE OR REPLACE FUNCTION public.is_public_restaurant_signup_allowed()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(
    (SELECT allow_public_restaurant_signup FROM public.platform_settings WHERE id = 1),
    true
  );
$$;

REVOKE ALL ON FUNCTION public.is_public_restaurant_signup_allowed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_restaurant_signup_allowed() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_restaurant_for_current_user(
  p_name text,
  p_slug text
)
RETURNS public.restaurants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_restaurant public.restaurants;
BEGIN
  IF v_user_id IS NULL OR coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'Une session utilisateur verifiee est requise';
  END IF;

  IF NOT public.is_public_restaurant_signup_allowed() AND NOT public.is_legacy_super_admin() THEN
    RAISE EXCEPTION 'Les inscriptions publiques de nouveaux restaurants sont desactivees sur cette instance';
  END IF;

  IF length(v_name) < 2 OR length(v_name) > 120 THEN
    RAISE EXCEPTION 'Le nom du restaurant doit contenir entre 2 et 120 caracteres';
  END IF;

  IF v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' OR length(v_slug) > 80 THEN
    RAISE EXCEPTION 'Slug de restaurant invalide';
  END IF;

  IF EXISTS (SELECT 1 FROM public.restaurant_members WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'Cet utilisateur appartient deja a un restaurant';
  END IF;

  INSERT INTO public.restaurants (name, slug, is_published)
  VALUES (v_name, v_slug, false)
  RETURNING * INTO v_restaurant;

  INSERT INTO public.restaurant_members (restaurant_id, user_id, role)
  VALUES (v_restaurant.id, v_user_id, 'owner');

  INSERT INTO public.delivery_settings (restaurant_id)
  VALUES (v_restaurant.id);

  RETURN v_restaurant;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_restaurant_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_restaurant_name text := btrim(coalesce(NEW.raw_user_meta_data ->> 'restaurant_name', ''));
  v_requested_slug text := lower(btrim(coalesce(NEW.raw_user_meta_data ->> 'restaurant_slug', '')));
  v_is_bootstrap boolean := coalesce(NEW.raw_app_meta_data ->> 'provisioned_by', '') = 'digimenu_bootstrap';
  v_slug text;
  v_restaurant_id uuid;
BEGIN
  IF coalesce(NEW.raw_user_meta_data ->> 'account_type', '') <> 'restaurant_admin' THEN
    RETURN NEW;
  END IF;

  -- Block unauthorized public restaurant registrations when disabled, while allowing trusted bootstrap provisioning
  IF NOT v_is_bootstrap AND NOT public.is_public_restaurant_signup_allowed() THEN
    RAISE EXCEPTION 'Les inscriptions publiques de nouveaux restaurants sont desactivees sur cette instance';
  END IF;

  IF length(v_restaurant_name) < 2 OR length(v_restaurant_name) > 120 THEN
    RAISE EXCEPTION 'Le nom du restaurant doit contenir entre 2 et 120 caracteres';
  END IF;

  v_slug := regexp_replace(v_requested_slug, '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  IF v_slug = '' THEN
    v_slug := 'restaurant-' || left(NEW.id::text, 8);
  END IF;

  IF EXISTS (SELECT 1 FROM public.restaurants WHERE slug = v_slug) THEN
    v_slug := left(v_slug, 70) || '-' || left(NEW.id::text, 8);
  END IF;

  INSERT INTO public.restaurants (name, slug, is_published)
  VALUES (v_restaurant_name, v_slug, false)
  RETURNING id INTO v_restaurant_id;

  INSERT INTO public.restaurant_members (restaurant_id, user_id, role)
  VALUES (v_restaurant_id, NEW.id, 'owner');

  INSERT INTO public.delivery_settings (restaurant_id)
  VALUES (v_restaurant_id);

  RETURN NEW;
END;
$$;
