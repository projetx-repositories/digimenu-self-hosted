-- Tenant-aware authorization and security helpers.
-- Membership checks are SECURITY DEFINER to avoid recursive RLS policies.

-- Remove obsolete security objects that may still exist on an upgraded database.
DROP TRIGGER IF EXISTS validate_order_security_trigger ON public.orders;
DROP TRIGGER IF EXISTS audit_order_changes_trigger ON public.orders;
DROP TRIGGER IF EXISTS audit_admin_operations_trigger ON public.orders;
DROP TRIGGER IF EXISTS audit_order_items_changes_trigger ON public.order_items;
DROP TRIGGER IF EXISTS audit_admin_operations_items_trigger ON public.order_items;

DROP FUNCTION IF EXISTS public.validate_order_security();
DROP FUNCTION IF EXISTS public.audit_order_changes();
DROP FUNCTION IF EXISTS public.audit_admin_operations();
DROP FUNCTION IF EXISTS public.check_rls_policies_integrity();
DROP FUNCTION IF EXISTS public.cleanup_old_security_logs();
DROP FUNCTION IF EXISTS public.sanitize_input(text);
DROP FUNCTION IF EXISTS public.log_security_event(text, jsonb, text);

CREATE OR REPLACE FUNCTION public.is_legacy_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admins
    WHERE id = auth.uid() AND is_super_admin = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_restaurant_member(
  target_restaurant_id uuid,
  allowed_roles text[] DEFAULT ARRAY['owner', 'admin', 'staff']::text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.restaurant_members
    WHERE restaurant_id = target_restaurant_id
      AND user_id = auth.uid()
      AND role = ANY(allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_restaurant(target_restaurant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_legacy_super_admin()
    OR public.is_restaurant_member(target_restaurant_id, ARRAY['owner', 'admin']::text[]);
$$;

CREATE OR REPLACE FUNCTION public.is_restaurant_owner(target_restaurant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_legacy_super_admin()
    OR public.is_restaurant_member(target_restaurant_id, ARRAY['owner']::text[]);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_legacy_super_admin() OR EXISTS (
    SELECT 1
    FROM public.restaurant_members
    WHERE user_id = auth.uid()
  );
$$;

-- Return only the restaurant attached to the current administrator.
-- JSONB keeps the frontend contract stable until Supabase types are regenerated.
CREATE OR REPLACE FUNCTION public.get_my_restaurant()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_jsonb(restaurant_row)
  FROM (
    SELECT r.*
    FROM public.restaurant_members AS rm
    JOIN public.restaurants AS r ON r.id = rm.restaurant_id
    WHERE rm.user_id = auth.uid()
    ORDER BY
      CASE rm.role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 ELSE 3 END,
      rm.created_at,
      r.id
    LIMIT 1
  ) AS restaurant_row;
$$;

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

-- Admin registrations are provisioned inside the same transaction as auth.users.
-- Anonymous customer sessions do not carry account_type=restaurant_admin and are ignored.
CREATE OR REPLACE FUNCTION public.handle_new_restaurant_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_restaurant_name text := btrim(coalesce(NEW.raw_user_meta_data ->> 'restaurant_name', ''));
  v_requested_slug text := lower(btrim(coalesce(NEW.raw_user_meta_data ->> 'restaurant_slug', '')));
  v_slug text;
  v_restaurant_id uuid;
BEGIN
  IF coalesce(NEW.raw_user_meta_data ->> 'account_type', '') <> 'restaurant_admin' THEN
    RETURN NEW;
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

DROP TRIGGER IF EXISTS provision_restaurant_admin ON auth.users;
CREATE TRIGGER provision_restaurant_admin
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_restaurant_admin();

CREATE OR REPLACE FUNCTION public.sanitize_input_enhanced(input_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN input_text IS NULL THEN NULL
    ELSE left(
      btrim(
        regexp_replace(
          regexp_replace(input_text, '<[^>]*>', '', 'gi'),
          '(javascript:|data:|vbscript:|[<>&"''`])',
          '',
          'gi'
        )
      ),
      500
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.validate_congo_phone_strict(phone_number text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT btrim(coalesce(phone_number, '')) ~ '^\+24206[0-9]{7}$';
$$;

CREATE OR REPLACE FUNCTION public.log_security_event(
  p_event_type text,
  p_event_data jsonb DEFAULT NULL,
  p_severity text DEFAULT 'INFO',
  p_restaurant_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.security_audit_log (
    event_type, restaurant_id, user_id, event_data, severity
  )
  VALUES (
    left(coalesce(p_event_type, 'unknown'), 100),
    p_restaurant_id,
    auth.uid(),
    p_event_data,
    CASE WHEN p_severity IN ('INFO', 'WARN', 'ERROR', 'CRITICAL') THEN p_severity ELSE 'INFO' END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  identifier text,
  max_attempts integer DEFAULT 10,
  window_minutes integer DEFAULT 15
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_identifier text := left(btrim(coalesce(identifier, '')), 250);
  v_attempts integer;
BEGIN
  IF v_identifier = '' OR max_attempts < 1 OR window_minutes < 1 THEN
    RETURN false;
  END IF;

  INSERT INTO public.request_rate_limits AS limits (identifier, attempts, window_start, updated_at)
  VALUES (v_identifier, 1, now(), now())
  ON CONFLICT (identifier) DO UPDATE
  SET attempts = CASE
        WHEN limits.window_start <= now() - make_interval(mins => window_minutes) THEN 1
        ELSE limits.attempts + 1
      END,
      window_start = CASE
        WHEN limits.window_start <= now() - make_interval(mins => window_minutes) THEN now()
        ELSE limits.window_start
      END,
      updated_at = now()
  RETURNING attempts INTO v_attempts;

  RETURN v_attempts <= max_attempts;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_menu_item_tenant()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_category_restaurant_id uuid;
BEGIN
  IF NEW.category_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT restaurant_id INTO v_category_restaurant_id
  FROM public.categories
  WHERE id = NEW.category_id;

  IF v_category_restaurant_id IS DISTINCT FROM NEW.restaurant_id THEN
    RAISE EXCEPTION 'La categorie et le plat doivent appartenir au meme restaurant';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_menu_item_variant_tenant()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_item_restaurant_id uuid;
  v_variant_restaurant_id uuid;
BEGIN
  SELECT restaurant_id INTO v_item_restaurant_id FROM public.menu_items WHERE id = NEW.menu_item_id;
  SELECT restaurant_id INTO v_variant_restaurant_id FROM public.variants WHERE id = NEW.variant_id;

  IF v_item_restaurant_id IS NULL OR v_variant_restaurant_id IS NULL
     OR v_item_restaurant_id IS DISTINCT FROM v_variant_restaurant_id THEN
    RAISE EXCEPTION 'Le plat et la variante doivent appartenir au meme restaurant';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_menu_item_tenant_trigger ON public.menu_items;
CREATE TRIGGER validate_menu_item_tenant_trigger
BEFORE INSERT OR UPDATE OF restaurant_id, category_id ON public.menu_items
FOR EACH ROW EXECUTE FUNCTION public.validate_menu_item_tenant();

DROP TRIGGER IF EXISTS validate_menu_item_variant_tenant_trigger ON public.menu_item_variants;
CREATE TRIGGER validate_menu_item_variant_tenant_trigger
BEFORE INSERT OR UPDATE OF menu_item_id, variant_id ON public.menu_item_variants
FOR EACH ROW EXECUTE FUNCTION public.validate_menu_item_variant_tenant();

REVOKE ALL ON FUNCTION public.create_restaurant_for_current_user(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_restaurant_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_security_event(text, jsonb, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_legacy_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_restaurant_member(uuid, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_manage_restaurant(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_restaurant_owner(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_restaurant() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_legacy_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_restaurant_member(uuid, text[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_restaurant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_restaurant_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_restaurant() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_restaurant_for_current_user(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.log_security_event(text, jsonb, text, uuid) TO service_role;
