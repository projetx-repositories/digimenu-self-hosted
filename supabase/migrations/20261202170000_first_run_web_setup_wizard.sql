-- Graphical Web First-Run Setup Wizard (/setup) & Dynamic Platform Configuration
-- Allows zero-question 1-line server installation followed by secure browser-based onboarding,
-- permanently locking `/setup` inside an EXCLUSIVE transaction once the first owner is created.

ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS setup_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS default_tenant_slug text,
  ADD COLUMN IF NOT EXISTS media_provider text NOT NULL DEFAULT 'supabase',
  ADD COLUMN IF NOT EXISTS cloudinary_cloud_name text,
  ADD COLUMN IF NOT EXISTS cloudinary_upload_preset text,
  ADD COLUMN IF NOT EXISTS custom_media_upload_url text,
  ADD COLUMN IF NOT EXISTS phone_validation_mode text NOT NULL DEFAULT 'e164',
  ADD COLUMN IF NOT EXISTS default_phone_dial_code text NOT NULL DEFAULT '+242';

ALTER TABLE public.platform_settings
  DROP CONSTRAINT IF EXISTS platform_settings_media_provider_check;
ALTER TABLE public.platform_settings
  ADD CONSTRAINT platform_settings_media_provider_check
  CHECK (media_provider IN ('supabase', 'cloudinary', 'custom'));

ALTER TABLE public.platform_settings
  DROP CONSTRAINT IF EXISTS platform_settings_phone_mode_check;
ALTER TABLE public.platform_settings
  ADD CONSTRAINT platform_settings_phone_mode_check
  CHECK (phone_validation_mode IN ('e164', 'congo_strict'));

-- Mark setup_completed = true automatically on upgrades where a managed restaurant already exists
UPDATE public.platform_settings
SET setup_completed = true,
    updated_at = now()
WHERE id = 1
  AND setup_completed = false
  AND EXISTS (
    SELECT 1
    FROM public.restaurant_members
    WHERE role IN ('owner', 'admin')
  );

-- Allow first-time owner registration when setup_completed is still false, even if allow_public_restaurant_signup was pre-set to false
CREATE OR REPLACE FUNCTION public.is_public_restaurant_signup_allowed()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(
    (
      SELECT (allow_public_restaurant_signup OR NOT setup_completed)
      FROM public.platform_settings
      WHERE id = 1
    ),
    true
  );
$$;

REVOKE ALL ON FUNCTION public.is_public_restaurant_signup_allowed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_restaurant_signup_allowed() TO anon, authenticated, service_role;

-- Atomic one-time completion of the graphical /setup wizard.
-- Can ONLY succeed once on a fresh instance before setup_completed becomes true and before any super-admin exists.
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
  v_mode text := CASE WHEN lower(btrim(coalesce(p_deployment_mode, ''))) = 'multi' THEN 'multi' ELSE 'single' END;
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

  -- Serialize concurrent calls so setup can only ever be completed once
  LOCK TABLE public.platform_settings IN EXCLUSIVE MODE;

  SELECT * INTO v_settings
  FROM public.platform_settings
  WHERE id = 1
  FOR UPDATE;

  IF v_settings.setup_completed OR EXISTS (SELECT 1 FROM public.admins WHERE is_super_admin = true) THEN
    RAISE EXCEPTION 'Cette instance DigiMenu a deja ete configuree';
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

  -- Promote initial installer to instance super-admin
  INSERT INTO public.admins (id, is_super_admin)
  VALUES (v_user_id, true)
  ON CONFLICT (id) DO UPDATE SET is_super_admin = true;

  -- Finalize initial restaurant currency & publication state
  UPDATE public.restaurants
  SET currency = v_currency,
      is_published = coalesce(p_publish_restaurant, true),
      updated_at = now()
  WHERE id = v_restaurant_id;

  -- Persist dynamic platform configuration and permanently lock /setup
  UPDATE public.platform_settings
  SET setup_completed = true,
      deployment_mode = v_mode,
      allow_public_restaurant_signup = CASE WHEN v_mode = 'single' THEN coalesce(p_allow_public_signup, false) ELSE coalesce(p_allow_public_signup, true) END,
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
