-- The rotating code is a second proof after the printed table QR identifies
-- the table. Existing restaurants retain their current verification mode.
ALTER TABLE public.delivery_settings
  DROP CONSTRAINT IF EXISTS delivery_settings_dine_in_verification_mode_check;
ALTER TABLE public.delivery_settings
  ADD CONSTRAINT delivery_settings_dine_in_verification_mode_check
  CHECK (dine_in_verification_mode IN ('standard', 'manual', 'rotating_qr'));

CREATE TABLE public.dine_in_qr_tokens (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  token_hash bytea NOT NULL CHECK (octet_length(token_hash) = 32),
  issued_by uuid NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CONSTRAINT dine_in_qr_tokens_expiry_check CHECK (expires_at > issued_at)
);

CREATE TABLE public.dine_in_session_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_session_id uuid NOT NULL REFERENCES public.table_sessions(id) ON DELETE CASCADE,
  client_id uuid NOT NULL,
  authorized_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (table_session_id, client_id),
  CONSTRAINT dine_in_session_authorizations_expiry_check CHECK (expires_at > authorized_at)
);
CREATE INDEX dine_in_session_authorizations_client_idx
  ON public.dine_in_session_authorizations(client_id, table_session_id, expires_at);

ALTER TABLE public.dine_in_qr_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dine_in_session_authorizations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dine_in_qr_tokens FROM anon, authenticated;
REVOKE ALL ON public.dine_in_session_authorizations FROM anon, authenticated;

-- Only staff of a restaurant using this mode can display a new code. Rotating
-- the code invalidates the previous one for new authorizations, while phones
-- already authorized to an open table session keep their visit access.
CREATE FUNCTION public.issue_rotating_dine_in_token(p_restaurant_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_token text;
  v_expires_at timestamptz;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_restaurant_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'Restaurant introuvable ou accès non autorisé';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.delivery_settings d
    WHERE d.restaurant_id = p_restaurant_id
      AND d.dine_in_enabled
      AND d.dine_in_verification_mode = 'rotating_qr'
  ) THEN
    RAISE EXCEPTION 'Le QR renouvelé n est pas activé pour ce restaurant';
  END IF;

  v_token := replace(gen_random_uuid()::text, '-', '');
  v_expires_at := clock_timestamp() + interval '90 seconds';
  INSERT INTO public.dine_in_qr_tokens AS current_token
    (restaurant_id, token_hash, issued_by, issued_at, expires_at)
  VALUES (
    p_restaurant_id, sha256(convert_to(v_token, 'UTF8')),
    auth.uid(), clock_timestamp(), v_expires_at
  )
  ON CONFLICT (restaurant_id) DO UPDATE SET
    token_hash = EXCLUDED.token_hash,
    issued_by = EXCLUDED.issued_by,
    issued_at = EXCLUDED.issued_at,
    expires_at = EXCLUDED.expires_at;

  PERFORM public.log_security_event(
    'dine_in_qr_issued',
    jsonb_build_object('expires_at', v_expires_at),
    'INFO', p_restaurant_id
  );
  RETURN jsonb_build_object('token', v_token, 'expires_at', v_expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.issue_rotating_dine_in_token(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.issue_rotating_dine_in_token(uuid) TO authenticated;

-- The anonymous customer's Auth identity, table and session are recorded by
-- this RPC. No client can write an authorization through the Data API.
CREATE FUNCTION public.authorize_table_session(p_table_id uuid, p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_restaurant_id uuid;
  v_session public.table_sessions;
  v_token_hash bytea;
BEGIN
  IF auth.uid() IS NULL OR p_table_id IS NULL
     OR p_token IS NULL OR p_token !~ '^[0-9a-f]{32}$' THEN
    RAISE EXCEPTION 'QR invalide ou expiré';
  END IF;

  SELECT t.restaurant_id INTO v_restaurant_id
  FROM public.tables t
  JOIN public.restaurants r ON r.id = t.restaurant_id
  WHERE t.id = p_table_id AND t.is_active AND r.is_published
  FOR UPDATE OF t;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.delivery_settings d
    WHERE d.restaurant_id = v_restaurant_id
      AND d.dine_in_enabled
      AND d.dine_in_verification_mode = 'rotating_qr'
  ) THEN
    RAISE EXCEPTION 'QR invalide ou expiré';
  END IF;

  SELECT token_hash INTO v_token_hash
  FROM public.dine_in_qr_tokens
  WHERE restaurant_id = v_restaurant_id
    AND expires_at > clock_timestamp()
  FOR SHARE;
  IF v_token_hash IS NULL
     OR v_token_hash IS DISTINCT FROM sha256(convert_to(p_token, 'UTF8')) THEN
    RAISE EXCEPTION 'QR invalide ou expiré';
  END IF;

  UPDATE public.table_sessions SET status = 'expired'
  WHERE table_id = p_table_id AND status = 'open' AND expires_at <= clock_timestamp();
  SELECT * INTO v_session FROM public.table_sessions
  WHERE table_id = p_table_id AND status = 'open' AND expires_at > clock_timestamp()
  FOR UPDATE;
  IF v_session.id IS NULL THEN
    INSERT INTO public.table_sessions (restaurant_id, table_id)
    VALUES (v_restaurant_id, p_table_id) RETURNING * INTO v_session;
  END IF;

  INSERT INTO public.dine_in_session_authorizations
    (restaurant_id, table_session_id, client_id, expires_at)
  VALUES (v_restaurant_id, v_session.id, auth.uid(), v_session.expires_at)
  ON CONFLICT (table_session_id, client_id) DO UPDATE SET
    authorized_at = clock_timestamp(),
    expires_at = EXCLUDED.expires_at;

  PERFORM public.log_security_event(
    'dine_in_qr_authorized',
    jsonb_build_object('session_id', v_session.id, 'table_id', p_table_id),
    'INFO', v_restaurant_id
  );
  RETURN jsonb_build_object('session_id', v_session.id, 'expires_at', v_session.expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.authorize_table_session(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authorize_table_session(uuid, text) TO authenticated;

CREATE FUNCTION public.get_table_session_authorization(p_table_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_session_id uuid;
  v_expires_at timestamptz;
BEGIN
  IF auth.uid() IS NULL OR p_table_id IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT session_row.id, session_row.expires_at
  INTO v_session_id, v_expires_at
  FROM public.dine_in_session_authorizations access_row
  JOIN public.table_sessions session_row
    ON session_row.id = access_row.table_session_id
  JOIN public.delivery_settings settings
    ON settings.restaurant_id = session_row.restaurant_id
  WHERE session_row.table_id = p_table_id
    AND session_row.status = 'open'
    AND session_row.expires_at > clock_timestamp()
    AND access_row.client_id = auth.uid()
    AND access_row.restaurant_id = session_row.restaurant_id
    AND access_row.expires_at > clock_timestamp()
    AND settings.dine_in_enabled
    AND settings.dine_in_verification_mode = 'rotating_qr'
  LIMIT 1;
  IF v_session_id IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object('session_id', v_session_id, 'expires_at', v_expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.get_table_session_authorization(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_table_session_authorization(uuid) TO authenticated;

-- create_order_atomic remains the only client order entrypoint. Its INSERT
-- cannot commit in rotating_qr mode without the authorization for this visit.
CREATE FUNCTION public.require_rotating_qr_order_authorization()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.delivery_method = 'dine_in' AND NOT EXISTS (
    SELECT 1 FROM public.delivery_settings d
    WHERE d.restaurant_id = NEW.restaurant_id AND d.dine_in_enabled
  ) THEN
    RAISE EXCEPTION 'Les commandes sur place sont désactivées';
  END IF;
  IF NEW.delivery_method = 'dine_in' AND EXISTS (
    SELECT 1 FROM public.delivery_settings d
    WHERE d.restaurant_id = NEW.restaurant_id
      AND d.dine_in_verification_mode = 'rotating_qr'
  ) THEN
    IF NEW.table_session_id IS NULL OR NOT EXISTS (
      SELECT 1
      FROM public.dine_in_session_authorizations access_row
      JOIN public.table_sessions session_row
        ON session_row.id = access_row.table_session_id
      WHERE access_row.table_session_id = NEW.table_session_id
        AND access_row.restaurant_id = NEW.restaurant_id
        AND access_row.client_id = auth.uid()
        AND NEW.client_id = auth.uid()
        AND access_row.expires_at > clock_timestamp()
        AND session_row.restaurant_id = NEW.restaurant_id
        AND session_row.status = 'open'
        AND session_row.expires_at > clock_timestamp()
    ) THEN
      RAISE EXCEPTION 'Scannez le QR renouvelé du restaurant avant de commander';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER require_rotating_qr_order_authorization_before_insert
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.require_rotating_qr_order_authorization();
REVOKE ALL ON FUNCTION public.require_rotating_qr_order_authorization() FROM PUBLIC;
