CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

ALTER TABLE public.delivery_settings
  DROP CONSTRAINT IF EXISTS delivery_settings_dine_in_verification_mode_check;
ALTER TABLE public.delivery_settings
  ADD CONSTRAINT delivery_settings_dine_in_verification_mode_check
  CHECK (dine_in_verification_mode IN ('standard', 'manual', 'rotating_qr', 'geofence'));

CREATE TABLE public.dine_in_geofences (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  points jsonb NOT NULL,
  area extensions.geometry(Polygon, 4326) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NOT NULL
);
CREATE TABLE public.dine_in_location_authorizations (
  table_session_id uuid NOT NULL REFERENCES public.table_sessions(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  client_id uuid NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (table_session_id, client_id)
);
CREATE INDEX dine_in_location_authorizations_client_idx
  ON public.dine_in_location_authorizations(client_id, expires_at);
ALTER TABLE public.dine_in_geofences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dine_in_location_authorizations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dine_in_geofences FROM anon, authenticated;
REVOKE ALL ON public.dine_in_location_authorizations FROM anon, authenticated;

CREATE FUNCTION public.get_dine_in_geofence(p_restaurant_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_points jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_restaurant_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'Accès au restaurant refusé';
  END IF;
  SELECT points INTO v_points FROM public.dine_in_geofences
  WHERE restaurant_id = p_restaurant_id;
  RETURN v_points;
END;
$$;
REVOKE ALL ON FUNCTION public.get_dine_in_geofence(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_dine_in_geofence(uuid) TO authenticated;

CREATE FUNCTION public.save_dine_in_geofence(p_restaurant_id uuid, p_points jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_area extensions.geometry(Polygon, 4326);
  v_ring jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_restaurant_member(p_restaurant_id) THEN
    RAISE EXCEPTION 'Accès au restaurant refusé';
  END IF;
  IF jsonb_typeof(p_points) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_points) NOT BETWEEN 3 AND 20 THEN
    RAISE EXCEPTION 'Tracez entre 3 et 20 points sur la carte';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_points) AS point(value)
    WHERE jsonb_typeof(point.value) <> 'array'
       OR jsonb_array_length(point.value) <> 2
       OR jsonb_typeof(point.value -> 0) <> 'number'
       OR jsonb_typeof(point.value -> 1) <> 'number'
       OR (point.value ->> 0)::numeric NOT BETWEEN -180 AND 180
       OR (point.value ->> 1)::numeric NOT BETWEEN -90 AND 90
  ) THEN
    RAISE EXCEPTION 'Les coordonnées du périmètre sont invalides';
  END IF;
  v_ring := p_points || jsonb_build_array(p_points -> 0);
  v_area := extensions.ST_SetSRID(extensions.ST_GeomFromGeoJSON(
    jsonb_build_object('type', 'Polygon', 'coordinates', jsonb_build_array(v_ring))::text
  ), 4326);
  IF NOT extensions.ST_IsValid(v_area)
     OR extensions.ST_Area(v_area::extensions.geography) < 10
     OR extensions.ST_Area(v_area::extensions.geography) > 1000000 THEN
    RAISE EXCEPTION 'Périmètre invalide ou trop étendu (maximum 1 km²)';
  END IF;
  INSERT INTO public.dine_in_geofences (restaurant_id, points, area, updated_by)
  VALUES (p_restaurant_id, p_points, v_area, auth.uid())
  ON CONFLICT (restaurant_id) DO UPDATE SET
    points = EXCLUDED.points, area = EXCLUDED.area,
    updated_at = clock_timestamp(), updated_by = EXCLUDED.updated_by;
  RETURN p_points;
END;
$$;
REVOKE ALL ON FUNCTION public.save_dine_in_geofence(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_dine_in_geofence(uuid,jsonb) TO authenticated;

-- A fresh browser measurement creates a short, session-bound permission.
-- Coordinates are used only for this check and are never stored.
CREATE FUNCTION public.authorize_table_session_by_location(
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
  FROM public.tables t JOIN public.restaurants r ON r.id = t.restaurant_id
  WHERE t.id = p_table_id AND t.is_active AND r.is_published
  FOR UPDATE OF t;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.delivery_settings d
    WHERE d.restaurant_id = v_restaurant_id AND d.dine_in_enabled
      AND d.dine_in_verification_mode = 'geofence'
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
REVOKE ALL ON FUNCTION public.authorize_table_session_by_location(uuid,double precision,double precision,double precision,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authorize_table_session_by_location(uuid,double precision,double precision,double precision,timestamptz) TO authenticated;

CREATE FUNCTION public.get_table_session_location_authorization(p_table_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_session_id uuid; v_expires_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NULL; END IF;
  SELECT session_row.id, access_row.expires_at INTO v_session_id, v_expires_at
  FROM public.dine_in_location_authorizations access_row
  JOIN public.table_sessions session_row ON session_row.id = access_row.table_session_id
  JOIN public.delivery_settings settings ON settings.restaurant_id = session_row.restaurant_id
  WHERE session_row.table_id = p_table_id
    AND session_row.status = 'open' AND session_row.expires_at > clock_timestamp()
    AND access_row.client_id = auth.uid()
    AND access_row.restaurant_id = session_row.restaurant_id
    AND access_row.expires_at > clock_timestamp()
    AND settings.dine_in_enabled AND settings.dine_in_verification_mode = 'geofence'
  LIMIT 1;
  IF v_session_id IS NULL THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('session_id', v_session_id, 'expires_at', v_expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.get_table_session_location_authorization(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_table_session_location_authorization(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.require_rotating_qr_order_authorization()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_mode text;
BEGIN
  IF NEW.delivery_method <> 'dine_in' THEN RETURN NEW; END IF;
  SELECT d.dine_in_verification_mode INTO v_mode FROM public.delivery_settings d
  WHERE d.restaurant_id = NEW.restaurant_id AND d.dine_in_enabled;
  IF v_mode IS NULL THEN
    RAISE EXCEPTION 'Les commandes sur place sont désactivées';
  END IF;
  IF v_mode = 'rotating_qr' AND (NEW.table_session_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.dine_in_session_authorizations access_row
    JOIN public.table_sessions session_row ON session_row.id = access_row.table_session_id
    WHERE access_row.table_session_id = NEW.table_session_id
      AND access_row.restaurant_id = NEW.restaurant_id
      AND access_row.client_id = auth.uid() AND NEW.client_id = auth.uid()
      AND access_row.expires_at > clock_timestamp()
      AND session_row.restaurant_id = NEW.restaurant_id AND session_row.status = 'open'
      AND session_row.expires_at > clock_timestamp()
  )) THEN
    RAISE EXCEPTION 'Scannez le QR renouvelé du restaurant avant de commander';
  END IF;
  IF v_mode = 'geofence' AND (NEW.table_session_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.dine_in_location_authorizations access_row
    JOIN public.table_sessions session_row ON session_row.id = access_row.table_session_id
    WHERE access_row.table_session_id = NEW.table_session_id
      AND access_row.restaurant_id = NEW.restaurant_id
      AND access_row.client_id = auth.uid() AND NEW.client_id = auth.uid()
      AND access_row.expires_at > clock_timestamp()
      AND session_row.restaurant_id = NEW.restaurant_id AND session_row.status = 'open'
      AND session_row.expires_at > clock_timestamp()
  )) THEN
    RAISE EXCEPTION 'Vérifiez votre position près du restaurant avant de commander';
  END IF;
  RETURN NEW;
END;
$$;
