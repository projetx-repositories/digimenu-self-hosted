-- The browser may register the first owner, but only the server operator can
-- promote that owner. Keep the previous implementation private and call it
-- only after a one-time installation token has been verified.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.initial_setup_gate (
  id integer PRIMARY KEY CHECK (id = 1),
  token_hash text NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$')
);
REVOKE ALL ON private.initial_setup_gate FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.complete_initial_instance_setup(
  text, boolean, text, boolean, text, text, text, text, text
) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.complete_initial_instance_setup(
  text, boolean, text, boolean, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.complete_initial_instance_setup(
  p_deployment_mode text,
  p_allow_public_signup boolean,
  p_currency text,
  p_publish_restaurant boolean,
  p_media_provider text,
  p_cloudinary_cloud_name text,
  p_cloudinary_upload_preset text,
  p_custom_media_upload_url text,
  p_default_phone_dial_code text,
  p_setup_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_expected_hash text;
  v_actual_hash text;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL
     OR coalesce((SELECT auth.jwt()) ->> 'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'Compte administrateur requis';
  END IF;

  IF p_setup_token IS NULL OR length(p_setup_token) < 32 THEN
    RAISE EXCEPTION 'Code d''installation invalide';
  END IF;

  SELECT token_hash INTO v_expected_hash
  FROM private.initial_setup_gate
  WHERE id = 1
  FOR UPDATE;

  v_actual_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(p_setup_token, 'UTF8')),
    'hex'
  );
  IF v_expected_hash IS NULL OR v_expected_hash <> v_actual_hash THEN
    RAISE EXCEPTION 'Code d''installation invalide';
  END IF;

  v_result := private.complete_initial_instance_setup(
    p_deployment_mode,
    p_allow_public_signup,
    p_currency,
    p_publish_restaurant,
    p_media_provider,
    p_cloudinary_cloud_name,
    p_cloudinary_upload_preset,
    p_custom_media_upload_url,
    p_default_phone_dial_code
  );
  DELETE FROM private.initial_setup_gate WHERE id = 1;
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_initial_instance_setup(
  text, boolean, text, boolean, text, text, text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_initial_instance_setup(
  text, boolean, text, boolean, text, text, text, text, text, text
) TO authenticated;
