-- An expired visit keeps its bill until payment. A new visit must not silently
-- split an outstanding bill for the same table.
CREATE OR REPLACE FUNCTION public.reject_unpaid_table_session_reopen()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.table_sessions previous_session
    WHERE previous_session.table_id = NEW.table_id
      AND previous_session.status = 'expired'
      AND EXISTS (
        SELECT 1 FROM public.orders previous_order
        WHERE previous_order.table_session_id = previous_session.id
          AND previous_order.status <> 'cancelled'
      )
  ) THEN
    RAISE EXCEPTION 'Addition précédente non encaissée pour cette table';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER reject_unpaid_table_session_reopen_before_insert
BEFORE INSERT ON public.table_sessions
FOR EACH ROW EXECUTE FUNCTION public.reject_unpaid_table_session_reopen();

ALTER TABLE public.orders
  ADD COLUMN dine_in_decided_by uuid,
  ADD COLUMN dine_in_decided_at timestamptz;

-- The trigger records the actual authenticated actor, including decisions
-- made by owners through their existing direct UPDATE permission.
CREATE OR REPLACE FUNCTION public.enforce_manual_dine_in_approval()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.dine_in_approval_status = 'pending' THEN
    IF NEW.status = 'confirmed' AND OLD.status = 'pending' THEN
      NEW.dine_in_approval_status := 'approved';
      NEW.dine_in_decided_by := auth.uid();
      NEW.dine_in_decided_at := now();
    ELSIF NEW.status = 'cancelled' AND OLD.status = 'pending' THEN
      NEW.dine_in_approval_status := 'rejected';
      NEW.dine_in_decided_by := auth.uid();
      NEW.dine_in_decided_at := now();
    ELSIF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.dine_in_approval_status IS DISTINCT FROM OLD.dine_in_approval_status
       OR NEW.dine_in_decided_by IS DISTINCT FROM OLD.dine_in_decided_by
       OR NEW.dine_in_decided_at IS DISTINCT FROM OLD.dine_in_decided_at THEN
      RAISE EXCEPTION 'Cette commande sur place doit être validée ou refusée';
    END IF;
  ELSIF NEW.dine_in_approval_status IS DISTINCT FROM OLD.dine_in_approval_status
     OR NEW.dine_in_decided_by IS DISTINCT FROM OLD.dine_in_decided_by
     OR NEW.dine_in_decided_at IS DISTINCT FROM OLD.dine_in_decided_at THEN
    RAISE EXCEPTION 'Décision de validation non modifiable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.audit_manual_dine_in_decision()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.dine_in_approval_status = 'pending'
     AND NEW.dine_in_approval_status IN ('approved', 'rejected') THEN
    PERFORM public.log_security_event(
      'dine_in_manual_decision',
      jsonb_build_object(
        'order_id', NEW.id,
        'decision', NEW.dine_in_approval_status,
        'decided_by', NEW.dine_in_decided_by,
        'decided_at', NEW.dine_in_decided_at
      ),
      'INFO', NEW.restaurant_id
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER audit_manual_dine_in_decision_after_update
AFTER UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.audit_manual_dine_in_decision();
REVOKE ALL ON FUNCTION public.audit_manual_dine_in_decision() FROM PUBLIC;

-- Staff can decide only a still-pending dine-in order in their own restaurant.
-- Lock order matches settlement: table, session, then order.
CREATE OR REPLACE FUNCTION public.review_dine_in_order(
  p_order_id uuid,
  p_accept boolean
)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_restaurant_id uuid;
  v_session_id uuid;
  v_session public.table_sessions;
  v_order public.orders;
  v_target_status text;
  v_target_approval text;
BEGIN
  IF p_order_id IS NULL OR p_accept IS NULL OR auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Commande introuvable ou accès non autorisé';
  END IF;

  SELECT restaurant_id, table_session_id
  INTO v_restaurant_id, v_session_id
  FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND OR v_session_id IS NULL
     OR NOT public.is_restaurant_member(v_restaurant_id) THEN
    RAISE EXCEPTION 'Commande introuvable ou accès non autorisé';
  END IF;

  PERFORM 1 FROM public.tables t
  JOIN public.table_sessions s ON s.table_id = t.id
  WHERE s.id = v_session_id FOR UPDATE OF t;
  SELECT * INTO v_session FROM public.table_sessions
  WHERE id = v_session_id FOR UPDATE;
  SELECT * INTO v_order FROM public.orders
  WHERE id = p_order_id FOR UPDATE;

  IF v_order.id IS NULL OR v_order.restaurant_id IS DISTINCT FROM v_restaurant_id
     OR v_order.table_session_id IS DISTINCT FROM v_session_id
     OR v_session.restaurant_id IS DISTINCT FROM v_restaurant_id THEN
    RAISE EXCEPTION 'Commande introuvable ou accès non autorisé';
  END IF;
  IF v_session.status = 'paid' THEN
    RAISE EXCEPTION 'Addition déjà encaissée';
  END IF;

  IF p_accept THEN
    v_target_status := 'confirmed';
    v_target_approval := 'approved';
  ELSE
    v_target_status := 'cancelled';
    v_target_approval := 'rejected';
  END IF;
  IF v_order.dine_in_approval_status = v_target_approval
     AND v_order.status = v_target_status THEN
    RETURN v_target_status;
  END IF;
  IF v_order.dine_in_approval_status IS DISTINCT FROM 'pending'
     OR v_order.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Cette commande a déjà été traitée';
  END IF;

  UPDATE public.orders SET status = v_target_status WHERE id = p_order_id;
  RETURN v_target_status;
END;
$$;

REVOKE ALL ON FUNCTION public.review_dine_in_order(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_dine_in_order(uuid, boolean) TO authenticated;
