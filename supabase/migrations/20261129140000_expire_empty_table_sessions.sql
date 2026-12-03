-- Verified customers can open a table session before actually ordering.
-- Close abandoned empty sessions automatically, while preserving the normal
-- two-hour lifetime for sessions that contain at least one non-cancelled order.

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;

CREATE INDEX IF NOT EXISTS table_sessions_open_opened_at_idx
  ON public.table_sessions (opened_at)
  WHERE status = 'open';

CREATE OR REPLACE FUNCTION public.expire_idle_empty_table_sessions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_expired_count integer;
BEGIN
  WITH stale_sessions AS (
    SELECT session_row.id
    FROM public.table_sessions AS session_row
    WHERE session_row.status = 'open'
      AND session_row.opened_at <= clock_timestamp() - interval '15 minutes'
      AND NOT EXISTS (
        SELECT 1
        FROM public.orders AS order_row
        WHERE order_row.table_session_id = session_row.id
          AND order_row.status <> 'cancelled'
        )
    ORDER BY session_row.opened_at
    LIMIT 500
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.table_sessions AS session_row
  SET status = 'expired'
  FROM stale_sessions
  WHERE session_row.id = stale_sessions.id;

  GET DIAGNOSTICS v_expired_count = ROW_COUNT;
  RETURN v_expired_count;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_idle_empty_table_sessions() FROM PUBLIC, anon, authenticated;

-- Staff can release a table when a guest opened a session but left without
-- placing an order. Non-cancelled orders must still be settled or cancelled.
CREATE OR REPLACE FUNCTION public.close_empty_table_session(p_session_id uuid)
RETURNS public.table_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_session public.table_sessions;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise';
  END IF;

  -- Keep the same table-then-session lock order as order creation/settlement.
  PERFORM 1
  FROM public.tables AS table_row
  JOIN public.table_sessions AS session_row ON session_row.table_id = table_row.id
  WHERE session_row.id = p_session_id
    AND public.is_restaurant_member(session_row.restaurant_id)
  FOR UPDATE OF table_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session introuvable ou accès refusé';
  END IF;

  SELECT * INTO v_session
  FROM public.table_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF v_session.status <> 'open' THEN
    RAISE EXCEPTION 'Cette session est déjà terminée';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.orders AS order_row
    WHERE order_row.table_session_id = p_session_id
      AND order_row.status <> 'cancelled'
  ) THEN
    RAISE EXCEPTION 'Cette session contient des commandes. Encaissez l’addition ou annulez-les avant de libérer la table.';
  END IF;

  UPDATE public.table_sessions
  SET status = 'expired'
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;
REVOKE ALL ON FUNCTION public.close_empty_table_session(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_empty_table_session(uuid) TO authenticated;

SELECT cron.schedule(
  'expire-idle-empty-table-sessions',
  '* * * * *',
  'SELECT public.expire_idle_empty_table_sessions()'
);
