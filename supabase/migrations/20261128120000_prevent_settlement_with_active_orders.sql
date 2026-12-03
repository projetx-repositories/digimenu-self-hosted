-- Do not close a shared table session until each order is completed or cancelled.
-- Keep this guard in the database so every settlement entry point follows it.
CREATE OR REPLACE FUNCTION public.require_terminal_orders_before_settlement()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.status = 'paid'
     AND OLD.status IS DISTINCT FROM 'paid'
     AND EXISTS (
       SELECT 1
       FROM public.orders AS o
       WHERE o.table_session_id = NEW.id
         AND o.status NOT IN ('completed', 'cancelled')
     ) THEN
    RAISE EXCEPTION 'Terminez ou annulez toutes les commandes avant de clôturer la session';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER require_terminal_orders_before_settlement_before_update
BEFORE UPDATE OF status ON public.table_sessions
FOR EACH ROW EXECUTE FUNCTION public.require_terminal_orders_before_settlement();

CREATE OR REPLACE FUNCTION public.settle_table_session(p_session_id uuid)
RETURNS public.table_sessions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_session public.table_sessions;
BEGIN
  -- Lock the table first, matching create_order_atomic's lock order.
  PERFORM 1 FROM public.tables t
  JOIN public.table_sessions s ON s.table_id = t.id
  WHERE s.id = p_session_id FOR UPDATE OF t;
  SELECT * INTO v_session FROM public.table_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND OR NOT public.is_restaurant_member(v_session.restaurant_id) THEN
    RAISE EXCEPTION 'Session de table introuvable';
  END IF;
  IF v_session.status = 'paid' THEN
    RETURN v_session;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.table_session_id = p_session_id
      AND o.status NOT IN ('completed', 'cancelled')
  ) THEN
    RAISE EXCEPTION 'Terminez ou annulez toutes les commandes avant de clôturer la session';
  END IF;

  UPDATE public.table_sessions
  SET status = 'paid', paid_at = now(),
      settled_total = (SELECT coalesce(sum(total), 0) FROM public.orders
                       WHERE table_session_id = p_session_id AND status <> 'cancelled')
  WHERE id = p_session_id RETURNING * INTO v_session;
  RETURN v_session;
END;
$$;
