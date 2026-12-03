-- The first verified device opening a table session is its host.
-- New diners must be approved by that host before a dine-in order can be inserted.

ALTER TABLE public.table_sessions
  ADD COLUMN host_client_id uuid;

CREATE TABLE public.table_session_memberships (
  table_session_id uuid NOT NULL REFERENCES public.table_sessions(id) ON DELETE CASCADE,
  client_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('host', 'member')),
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (table_session_id, client_id)
);

CREATE TABLE public.table_session_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_session_id uuid NOT NULL REFERENCES public.table_sessions(id) ON DELETE CASCADE,
  client_id uuid NOT NULL,
  customer_name text NOT NULL,
  phone_suffix text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'expired')),
  requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '5 minutes'),
  decided_at timestamptz,
  CONSTRAINT table_session_join_request_expiry_check CHECK (expires_at > requested_at),
  CONSTRAINT table_session_join_request_phone_suffix_check CHECK (phone_suffix ~ '^$|^[0-9]{2,4}$')
);

CREATE INDEX table_session_join_requests_pending_idx
  ON public.table_session_join_requests(table_session_id, requested_at)
  WHERE status = 'pending';
CREATE UNIQUE INDEX table_session_join_requests_one_active_client_idx
  ON public.table_session_join_requests(table_session_id, client_id)
  WHERE status IN ('pending', 'approved', 'rejected');

-- Preserve access for diners already in open sessions when this migration is applied.
WITH first_orders AS (
  SELECT DISTINCT ON (o.table_session_id)
    o.table_session_id, o.client_id
  FROM public.orders AS o
  JOIN public.table_sessions AS s ON s.id = o.table_session_id
  WHERE s.status = 'open' AND o.delivery_method = 'dine_in' AND o.client_id IS NOT NULL
  ORDER BY o.table_session_id, o.created_at, o.id
)
UPDATE public.table_sessions AS s
SET host_client_id = first_orders.client_id
FROM first_orders
WHERE s.id = first_orders.table_session_id;

INSERT INTO public.table_session_memberships (table_session_id, client_id, role)
SELECT s.id, s.host_client_id, 'host'
FROM public.table_sessions AS s
WHERE s.status = 'open' AND s.host_client_id IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.table_session_memberships (table_session_id, client_id, role)
SELECT DISTINCT o.table_session_id, o.client_id, 'member'
FROM public.orders AS o
JOIN public.table_sessions AS s ON s.id = o.table_session_id
WHERE s.status = 'open' AND o.delivery_method = 'dine_in' AND o.client_id IS NOT NULL
ON CONFLICT DO NOTHING;

ALTER TABLE public.table_session_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_session_join_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.table_session_memberships FROM anon, authenticated;
REVOKE ALL ON public.table_session_join_requests FROM anon, authenticated;

CREATE FUNCTION public.initialize_table_session_host()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.host_client_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.initialize_table_session_host() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER initialize_table_session_host_before_insert
BEFORE INSERT ON public.table_sessions
FOR EACH ROW EXECUTE FUNCTION public.initialize_table_session_host();

CREATE FUNCTION public.add_table_session_host_membership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.host_client_id IS NOT NULL THEN
    INSERT INTO public.table_session_memberships (table_session_id, client_id, role)
    VALUES (NEW.id, NEW.host_client_id, 'host')
    ON CONFLICT (table_session_id, client_id) DO UPDATE SET role = 'host';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.add_table_session_host_membership() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER add_table_session_host_membership_after_insert
AFTER INSERT ON public.table_sessions
FOR EACH ROW EXECUTE FUNCTION public.add_table_session_host_membership();

CREATE OR REPLACE FUNCTION public.request_table_session_membership(
  p_table_id uuid, p_customer_name text, p_phone_suffix text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_client_id uuid := auth.uid();
  v_session public.table_sessions;
  v_request public.table_session_join_requests;
  v_mode text;
  v_name text := left(btrim(coalesce(p_customer_name, '')), 100);
  v_suffix text := right(regexp_replace(coalesce(p_phone_suffix, ''), '[^0-9]', '', 'g'), 4);
BEGIN
  IF v_client_id IS NULL OR p_table_id IS NULL OR length(v_name) < 2 THEN
    RAISE EXCEPTION 'Informations de demande invalides';
  END IF;
  IF v_suffix <> '' AND v_suffix !~ '^[0-9]{2,4}$' THEN
    RAISE EXCEPTION 'Numéro de téléphone invalide';
  END IF;

  -- Match the existing order and authorization lock order: table, then session.
  PERFORM 1 FROM public.tables AS t
  JOIN public.restaurants AS r ON r.id = t.restaurant_id
  WHERE t.id = p_table_id AND t.is_active AND r.is_published
  FOR UPDATE OF t;
  IF NOT FOUND THEN RAISE EXCEPTION 'Table indisponible'; END IF;

  SELECT * INTO v_session FROM public.table_sessions AS s
  WHERE s.table_id = p_table_id AND s.status = 'open'
    AND s.expires_at > clock_timestamp()
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'La session de cette table a expiré'; END IF;

  SELECT d.dine_in_verification_mode INTO v_mode
  FROM public.delivery_settings AS d
  WHERE d.restaurant_id = v_session.restaurant_id AND d.dine_in_enabled;
  IF v_mode IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.dine_in_location_authorizations AS a
    WHERE a.table_session_id = v_session.id AND a.restaurant_id = v_session.restaurant_id
      AND a.client_id = v_client_id AND a.expires_at > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Vérifiez votre présence près de la table avant de rejoindre';
  END IF;
  IF v_mode = 'rotating_qr' AND NOT EXISTS (
    SELECT 1 FROM public.dine_in_session_authorizations AS a
    WHERE a.table_session_id = v_session.id AND a.restaurant_id = v_session.restaurant_id
      AND a.client_id = v_client_id AND a.expires_at > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Scannez le QR actuel avant de rejoindre la table';
  END IF;

  -- A session created by an older flow without a host is claimed by its first verified diner.
  IF v_session.host_client_id IS NULL THEN
    UPDATE public.table_sessions AS s SET host_client_id = v_client_id
    WHERE s.id = v_session.id RETURNING * INTO v_session;
    INSERT INTO public.table_session_memberships (table_session_id, client_id, role)
    VALUES (v_session.id, v_client_id, 'host') ON CONFLICT DO NOTHING;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.table_session_memberships AS m
    WHERE m.table_session_id = v_session.id AND m.client_id = v_client_id
  ) THEN
    RETURN jsonb_build_object('status', 'approved', 'session_id', v_session.id);
  END IF;

  UPDATE public.table_session_join_requests AS q
  SET status = 'expired', decided_at = clock_timestamp()
  WHERE q.table_session_id = v_session.id AND q.client_id = v_client_id
    AND q.status = 'pending' AND q.expires_at <= clock_timestamp();
  SELECT * INTO v_request FROM public.table_session_join_requests AS q
  WHERE q.table_session_id = v_session.id AND q.client_id = v_client_id
    AND q.status IN ('pending', 'rejected')
  ORDER BY q.requested_at DESC LIMIT 1;
  IF v_request.id IS NOT NULL THEN
    IF v_request.status = 'rejected' THEN
      RETURN jsonb_build_object('status', 'rejected', 'session_id', v_session.id);
    END IF;
    RETURN jsonb_build_object('status', 'pending', 'request_id', v_request.id,
      'expires_at', v_request.expires_at, 'session_id', v_session.id);
  END IF;

  INSERT INTO public.table_session_join_requests
    (table_session_id, client_id, customer_name, phone_suffix)
  VALUES (v_session.id, v_client_id, v_name, v_suffix)
  RETURNING * INTO v_request;
  RETURN jsonb_build_object('status', 'pending', 'request_id', v_request.id,
    'expires_at', v_request.expires_at, 'session_id', v_session.id);
END;
$$;
REVOKE ALL ON FUNCTION public.request_table_session_membership(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_table_session_membership(uuid, text, text) TO authenticated;

CREATE FUNCTION public.get_table_session_join_request(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_request public.table_session_join_requests;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Session client requise'; END IF;
  SELECT * INTO v_request FROM public.table_session_join_requests AS q
  WHERE q.id = p_request_id AND q.client_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable'; END IF;
  IF v_request.status = 'pending' AND v_request.expires_at <= clock_timestamp() THEN
    UPDATE public.table_session_join_requests AS q
    SET status = 'expired', decided_at = clock_timestamp()
    WHERE q.id = v_request.id RETURNING * INTO v_request;
  END IF;
  RETURN jsonb_build_object('status', v_request.status, 'expires_at', v_request.expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.get_table_session_join_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_table_session_join_request(uuid) TO authenticated;

CREATE FUNCTION public.list_table_session_join_requests(p_restaurant_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN '[]'::jsonb; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'request_id', q.id, 'session_id', s.id, 'table_id', s.table_id,
      'table_number', t.number, 'customer_name', q.customer_name,
      'phone_suffix', q.phone_suffix, 'requested_at', q.requested_at,
      'expires_at', q.expires_at
    ) ORDER BY q.requested_at)
    FROM public.table_session_join_requests AS q
    JOIN public.table_sessions AS s ON s.id = q.table_session_id
    JOIN public.tables AS t ON t.id = s.table_id
    WHERE s.restaurant_id = p_restaurant_id AND s.host_client_id = auth.uid()
      AND s.status = 'open' AND s.expires_at > clock_timestamp()
      AND q.status = 'pending' AND q.expires_at > clock_timestamp()
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.list_table_session_join_requests(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_table_session_join_requests(uuid) TO authenticated;

CREATE FUNCTION public.decide_table_session_join_request(p_request_id uuid, p_approve boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_request public.table_session_join_requests;
  v_session public.table_sessions;
  v_table_id uuid;
BEGIN
  IF auth.uid() IS NULL OR p_request_id IS NULL OR p_approve IS NULL THEN
    RAISE EXCEPTION 'Décision invalide';
  END IF;
  SELECT s.table_id INTO v_table_id FROM public.table_session_join_requests AS q
  JOIN public.table_sessions AS s ON s.id = q.table_session_id WHERE q.id = p_request_id;
  IF v_table_id IS NULL THEN RAISE EXCEPTION 'Demande introuvable'; END IF;
  PERFORM 1 FROM public.tables AS t WHERE t.id = v_table_id FOR UPDATE;
  SELECT s.* INTO v_session FROM public.table_sessions AS s
  JOIN public.table_session_join_requests AS q ON q.table_session_id = s.id
  WHERE q.id = p_request_id FOR UPDATE OF s;
  IF NOT FOUND OR v_session.host_client_id IS DISTINCT FROM auth.uid()
     OR v_session.status <> 'open' OR v_session.expires_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'Vous ne pouvez pas valider cette demande';
  END IF;
  SELECT * INTO v_request FROM public.table_session_join_requests AS q
  WHERE q.id = p_request_id FOR UPDATE;
  IF v_request.status <> 'pending' OR v_request.expires_at <= clock_timestamp() THEN
    RAISE EXCEPTION 'Cette demande a expiré ou a déjà été traitée';
  END IF;
  UPDATE public.table_session_join_requests AS q
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      decided_at = clock_timestamp()
  WHERE q.id = p_request_id;
  IF p_approve THEN
    INSERT INTO public.table_session_memberships (table_session_id, client_id, role)
    VALUES (v_session.id, v_request.client_id, 'member') ON CONFLICT DO NOTHING;
  END IF;
  RETURN jsonb_build_object('status', CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END);
END;
$$;
REVOKE ALL ON FUNCTION public.decide_table_session_join_request(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decide_table_session_join_request(uuid, boolean) TO authenticated;

CREATE FUNCTION public.cancel_table_session_join_request(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.table_session_join_requests AS q
  SET status = 'cancelled', decided_at = clock_timestamp()
  FROM public.table_sessions AS s
  WHERE q.id = p_request_id AND q.client_id = auth.uid()
    AND q.status = 'pending' AND q.table_session_id = s.id AND s.status = 'open';
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable ou déjà traitée'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_table_session_join_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_table_session_join_request(uuid) TO authenticated;

CREATE FUNCTION public.require_table_session_membership_for_dine_in()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.delivery_method <> 'dine_in' THEN RETURN NEW; END IF;
  IF auth.uid() IS NULL OR NEW.client_id IS DISTINCT FROM auth.uid()
     OR NEW.table_session_id IS NULL OR NOT EXISTS (
       SELECT 1 FROM public.table_session_memberships AS m
       JOIN public.table_sessions AS s ON s.id = m.table_session_id
       WHERE m.table_session_id = NEW.table_session_id AND m.client_id = auth.uid()
         AND s.restaurant_id = NEW.restaurant_id AND s.status = 'open'
         AND s.expires_at > clock_timestamp() AND s.table_id IS NOT NULL
     ) THEN
    RAISE EXCEPTION 'Demandez à l’appareil hôte de valider votre accès à cette table';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.require_table_session_membership_for_dine_in() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER require_table_session_membership_before_dine_in_order
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.require_table_session_membership_for_dine_in();
