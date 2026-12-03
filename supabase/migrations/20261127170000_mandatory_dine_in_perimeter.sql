-- The perimeter is the mandatory base check for every on-site order.
-- The three modes add either no further check, staff review, or a rotating QR.
ALTER TABLE public.delivery_settings
  ALTER COLUMN dine_in_enabled SET DEFAULT false;

UPDATE public.delivery_settings AS settings
SET dine_in_enabled = false
WHERE settings.dine_in_enabled
  AND NOT EXISTS (
    SELECT 1 FROM public.dine_in_geofences AS area
    WHERE area.restaurant_id = settings.restaurant_id
  );

CREATE FUNCTION public.require_dine_in_area_before_enabling()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.dine_in_enabled AND NOT EXISTS (
    SELECT 1 FROM public.dine_in_geofences AS area
    WHERE area.restaurant_id = NEW.restaurant_id
  ) THEN
    RAISE EXCEPTION 'Enregistrez le périmètre avant d’activer les commandes sur place';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.require_dine_in_area_before_enabling() FROM PUBLIC;
CREATE TRIGGER require_dine_in_area_before_enabling
BEFORE INSERT OR UPDATE ON public.delivery_settings
FOR EACH ROW EXECUTE FUNCTION public.require_dine_in_area_before_enabling();

CREATE OR REPLACE FUNCTION public.authorize_table_session_by_location(
  p_table_id uuid, p_latitude double precision, p_longitude double precision,
  p_accuracy_m double precision, p_measured_at timestamptz
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_restaurant_id uuid;
  v_area extensions.geometry(Polygon, 4326);
  v_session public.table_sessions;
  v_expires_at timestamptz;
BEGIN
  IF auth.uid() IS NULL OR p_table_id IS NULL
     OR p_latitude IS NULL OR p_longitude IS NULL
     OR p_latitude NOT BETWEEN -90 AND 90 OR p_longitude NOT BETWEEN -180 AND 180
     OR p_accuracy_m IS NULL OR p_accuracy_m < 0 OR p_accuracy_m > 100
     OR p_measured_at IS NULL
     OR p_measured_at < clock_timestamp() - interval '30 seconds'
     OR p_measured_at > clock_timestamp() + interval '5 seconds' THEN
    RAISE EXCEPTION 'Position trop ancienne ou imprécise. Réessayez près du restaurant';
  END IF;
  SELECT t.restaurant_id INTO v_restaurant_id
  FROM public.tables AS t JOIN public.restaurants AS r ON r.id = t.restaurant_id
  WHERE t.id = p_table_id AND t.is_active AND r.is_published
  FOR UPDATE OF t;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.delivery_settings AS settings
    WHERE settings.restaurant_id = v_restaurant_id AND settings.dine_in_enabled
  ) THEN
    RAISE EXCEPTION 'Commande sur place indisponible pour cette table';
  END IF;
  SELECT area INTO v_area FROM public.dine_in_geofences
  WHERE restaurant_id = v_restaurant_id;
  IF v_area IS NULL OR NOT extensions.ST_Covers(
    v_area, extensions.ST_SetSRID(extensions.ST_MakePoint(p_longitude, p_latitude), 4326)
  ) THEN
    RAISE EXCEPTION 'Rapprochez-vous du restaurant pour commander sur place';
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
  v_expires_at := least(v_session.expires_at, clock_timestamp() + interval '2 minutes');
  INSERT INTO public.dine_in_location_authorizations
    (table_session_id, restaurant_id, client_id, verified_at, expires_at)
  VALUES (v_session.id, v_restaurant_id, auth.uid(), clock_timestamp(), v_expires_at)
  ON CONFLICT (table_session_id, client_id) DO UPDATE SET
    verified_at = EXCLUDED.verified_at, expires_at = EXCLUDED.expires_at;
  RETURN jsonb_build_object('session_id', v_session.id, 'expires_at', v_expires_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_table_session_location_authorization(p_table_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_session_id uuid; v_expires_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NULL; END IF;
  SELECT session_row.id, access_row.expires_at INTO v_session_id, v_expires_at
  FROM public.dine_in_location_authorizations AS access_row
  JOIN public.table_sessions AS session_row ON session_row.id = access_row.table_session_id
  JOIN public.delivery_settings AS settings ON settings.restaurant_id = session_row.restaurant_id
  JOIN public.dine_in_geofences AS area ON area.restaurant_id = session_row.restaurant_id
  WHERE session_row.table_id = p_table_id
    AND session_row.status = 'open' AND session_row.expires_at > clock_timestamp()
    AND access_row.client_id = auth.uid()
    AND access_row.restaurant_id = session_row.restaurant_id
    AND access_row.expires_at > clock_timestamp()
    AND settings.dine_in_enabled
  LIMIT 1;
  IF v_session_id IS NULL THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('session_id', v_session_id, 'expires_at', v_expires_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.require_rotating_qr_order_authorization()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_mode text;
BEGIN
  IF NEW.delivery_method <> 'dine_in' THEN RETURN NEW; END IF;
  SELECT settings.dine_in_verification_mode INTO v_mode
  FROM public.delivery_settings AS settings
  WHERE settings.restaurant_id = NEW.restaurant_id AND settings.dine_in_enabled;
  IF v_mode IS NULL THEN
    RAISE EXCEPTION 'Les commandes sur place sont désactivées';
  END IF;
  IF NEW.table_session_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.dine_in_location_authorizations AS access_row
    JOIN public.table_sessions AS session_row ON session_row.id = access_row.table_session_id
    JOIN public.dine_in_geofences AS area ON area.restaurant_id = session_row.restaurant_id
    WHERE access_row.table_session_id = NEW.table_session_id
      AND access_row.restaurant_id = NEW.restaurant_id
      AND access_row.client_id = auth.uid() AND NEW.client_id = auth.uid()
      AND access_row.expires_at > clock_timestamp()
      AND session_row.restaurant_id = NEW.restaurant_id AND session_row.status = 'open'
      AND session_row.expires_at > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Vérifiez votre position près du restaurant avant de commander';
  END IF;
  IF v_mode = 'rotating_qr' AND NOT EXISTS (
    SELECT 1 FROM public.dine_in_session_authorizations AS access_row
    JOIN public.table_sessions AS session_row ON session_row.id = access_row.table_session_id
    WHERE access_row.table_session_id = NEW.table_session_id
      AND access_row.restaurant_id = NEW.restaurant_id
      AND access_row.client_id = auth.uid() AND NEW.client_id = auth.uid()
      AND access_row.expires_at > clock_timestamp()
      AND session_row.restaurant_id = NEW.restaurant_id AND session_row.status = 'open'
      AND session_row.expires_at > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Scannez le QR renouvelé du restaurant avant de commander';
  END IF;
  RETURN NEW;
END;
$$;
