-- Dual-Edition Separation ('self_hosted' vs 'saas') & Multi-Domain Routing
-- 1. Adds `custom_domain` per restaurant for white-label domains (e.g. menu.chezmama.com)
-- 2. Adds `app_edition` & surface domain columns on `public.platform_settings`
-- 3. Hard-locks `self_hosted` edition so SaaS multi-restaurant mode & public signups can never be enabled on a restaurateur's server
-- 4. Provides `public.is_allowed_tls_domain(text)` for Caddy 2 On-Demand TLS automatic Let's Encrypt certificates

-- 1. Custom domain on restaurants
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS custom_domain text;

CREATE OR REPLACE FUNCTION public.normalize_restaurant_custom_domain()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.custom_domain IS NOT NULL THEN
    NEW.custom_domain := lower(btrim(NEW.custom_domain));
    NEW.custom_domain := regexp_replace(NEW.custom_domain, '^https?://', '');
    NEW.custom_domain := regexp_replace(NEW.custom_domain, '/.*$', '');
    IF NEW.custom_domain = '' THEN
      NEW.custom_domain := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_restaurants_custom_domain_trigger ON public.restaurants;
CREATE TRIGGER normalize_restaurants_custom_domain_trigger
BEFORE INSERT OR UPDATE OF custom_domain ON public.restaurants
FOR EACH ROW EXECUTE FUNCTION public.normalize_restaurant_custom_domain();

ALTER TABLE public.restaurants
  DROP CONSTRAINT IF EXISTS restaurants_custom_domain_format;
ALTER TABLE public.restaurants
  ADD CONSTRAINT restaurants_custom_domain_format
  CHECK (
    custom_domain IS NULL
    OR (
      length(custom_domain) <= 253
      AND custom_domain ~ '^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$'
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS restaurants_custom_domain_lower_uidx
  ON public.restaurants (lower(custom_domain))
  WHERE custom_domain IS NOT NULL;

-- 2. Platform edition & surface domains
ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS app_edition text NOT NULL DEFAULT 'saas',
  ADD COLUMN IF NOT EXISTS landing_domain text,
  ADD COLUMN IF NOT EXISTS admin_domain text,
  ADD COLUMN IF NOT EXISTS storefront_domain text,
  ADD COLUMN IF NOT EXISTS base_tenant_domain text;

ALTER TABLE public.platform_settings
  DROP CONSTRAINT IF EXISTS platform_settings_app_edition_check;
ALTER TABLE public.platform_settings
  ADD CONSTRAINT platform_settings_app_edition_check
  CHECK (app_edition IN ('self_hosted', 'saas'));

-- 3. Enforce single-restaurant & disabled public signup whenever app_edition = 'self_hosted'
CREATE OR REPLACE FUNCTION public.is_public_restaurant_signup_allowed()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(
    (
      SELECT CASE
        WHEN app_edition = 'self_hosted' THEN (NOT setup_completed)
        ELSE (allow_public_restaurant_signup OR NOT setup_completed)
      END
      FROM public.platform_settings
      WHERE id = 1
    ),
    true
  );
$$;

REVOKE ALL ON FUNCTION public.is_public_restaurant_signup_allowed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_restaurant_signup_allowed() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.complete_initial_instance_setup(
  p_deployment_mode text DEFAULT 'single',
  p_allow_public_signup boolean DEFAULT false,
  p_currency text DEFAULT 'FCFA',
  p_publish_restaurant boolean DEFAULT true,
  p_media_provider text DEFAULT 'supabase',
  p_cloudinary_cloud_name text DEFAULT NULL,
  p_cloudinary_upload_preset text DEFAULT NULL,
  p_custom_media_upload_url text DEFAULT NULL,
  p_default_phone_dial_code text DEFAULT '+242'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_settings public.platform_settings;
  v_restaurant_id uuid;
  v_restaurant_slug text;
  v_mode text;
  v_allow_signup boolean;
  v_provider text := lower(btrim(coalesce(p_media_provider, 'supabase')));
  v_currency text := coalesce(nullif(btrim(p_currency), ''), 'FCFA');
  v_dial_code text := coalesce(nullif(btrim(p_default_phone_dial_code), ''), '+242');
BEGIN
  IF v_user_id IS NULL OR coalesce((SELECT auth.jwt()) ->> 'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'Authentification administrateur requise pour finaliser l''installation';
  END IF;

  IF v_provider NOT IN ('supabase', 'cloudinary', 'custom') THEN
    RAISE EXCEPTION 'Fournisseur de medias invalide';
  END IF;

  LOCK TABLE public.platform_settings IN EXCLUSIVE MODE;

  SELECT * INTO v_settings
  FROM public.platform_settings
  WHERE id = 1
  FOR UPDATE;

  IF v_settings.setup_completed OR EXISTS (SELECT 1 FROM public.admins WHERE is_super_admin = true) THEN
    RAISE EXCEPTION 'Cette instance DigiMenu a deja ete configuree';
  END IF;

  -- Strictly lock self_hosted edition to single-restaurant mode (never SaaS)
  IF v_settings.app_edition = 'self_hosted' THEN
    v_mode := 'single';
    v_allow_signup := false;
  ELSE
    v_mode := CASE WHEN lower(btrim(coalesce(p_deployment_mode, ''))) = 'multi' THEN 'multi' ELSE 'single' END;
    v_allow_signup := CASE WHEN v_mode = 'single' THEN coalesce(p_allow_public_signup, false) ELSE coalesce(p_allow_public_signup, true) END;
  END IF;

  SELECT r.id, r.slug
  INTO v_restaurant_id, v_restaurant_slug
  FROM public.restaurants AS r
  JOIN public.restaurant_members AS rm ON rm.restaurant_id = r.id
  WHERE rm.user_id = v_user_id
    AND rm.role = 'owner'
  ORDER BY r.created_at ASC
  LIMIT 1;

  IF v_restaurant_id IS NULL THEN
    RAISE EXCEPTION 'Aucun etablissement proprietaire trouve pour ce compte';
  END IF;

  INSERT INTO public.admins (id, is_super_admin)
  VALUES (v_user_id, true)
  ON CONFLICT (id) DO UPDATE SET is_super_admin = true;

  UPDATE public.restaurants
  SET currency = v_currency,
      is_published = coalesce(p_publish_restaurant, true),
      updated_at = now()
  WHERE id = v_restaurant_id;

  UPDATE public.platform_settings
  SET setup_completed = true,
      deployment_mode = v_mode,
      allow_public_restaurant_signup = v_allow_signup,
      default_tenant_slug = v_restaurant_slug,
      media_provider = v_provider,
      cloudinary_cloud_name = nullif(btrim(coalesce(p_cloudinary_cloud_name, '')), ''),
      cloudinary_upload_preset = nullif(btrim(coalesce(p_cloudinary_upload_preset, '')), ''),
      custom_media_upload_url = nullif(btrim(coalesce(p_custom_media_upload_url, '')), ''),
      default_phone_dial_code = v_dial_code,
      updated_at = now()
  WHERE id = 1
  RETURNING * INTO v_settings;

  PERFORM public.log_security_event(
    'instance_setup_completed',
    jsonb_build_object(
      'restaurant_id', v_restaurant_id,
      'app_edition', v_settings.app_edition,
      'deployment_mode', v_mode,
      'media_provider', v_provider
    ),
    'INFO',
    v_restaurant_id
  );

  RETURN to_jsonb(v_settings);
END;
$$;

REVOKE ALL ON FUNCTION public.complete_initial_instance_setup(text, boolean, text, boolean, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_initial_instance_setup(text, boolean, text, boolean, text, text, text, text, text) TO authenticated;

-- 4. Fast domain allowlist verifier for Caddy 2 On-Demand TLS (`ask` endpoint)
CREATE OR REPLACE FUNCTION public.is_allowed_tls_domain(p_domain text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_domain text := lower(btrim(coalesce(p_domain, '')));
  v_settings public.platform_settings;
  v_subslug text;
BEGIN
  IF v_domain = '' OR length(v_domain) > 253 THEN
    RETURN false;
  END IF;

  SELECT * INTO v_settings FROM public.platform_settings WHERE id = 1;

  -- Check configured platform surface domains
  IF v_domain IN (
    lower(coalesce(v_settings.landing_domain, '')),
    'www.' || lower(coalesce(v_settings.landing_domain, '')),
    lower(coalesce(v_settings.admin_domain, '')),
    lower(coalesce(v_settings.storefront_domain, '')),
    lower(coalesce(v_settings.base_tenant_domain, ''))
  ) AND v_domain <> 'www.' THEN
    RETURN true;
  END IF;

  -- Check automatic SaaS tenant subdomains (<slug>.<base_tenant_domain>)
  IF v_settings.app_edition = 'saas'
     AND v_settings.base_tenant_domain IS NOT NULL
     AND right(v_domain, length(v_settings.base_tenant_domain) + 1) = '.' || lower(v_settings.base_tenant_domain) THEN
    v_subslug := left(v_domain, length(v_domain) - length(v_settings.base_tenant_domain) - 1);
    IF v_subslug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND EXISTS (
      SELECT 1 FROM public.restaurants WHERE slug = v_subslug
    ) THEN
      RETURN true;
    END IF;
  END IF;

  -- Check explicit custom domains registered by restaurants
  IF EXISTS (
    SELECT 1
    FROM public.restaurants
    WHERE lower(custom_domain) = v_domain
  ) THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.is_allowed_tls_domain(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_allowed_tls_domain(text) TO service_role;
