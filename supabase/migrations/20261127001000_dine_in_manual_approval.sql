-- Keep current restaurants on their existing flow until an owner selects manual review.
ALTER TABLE public.delivery_settings
  ADD COLUMN dine_in_verification_mode text NOT NULL DEFAULT 'standard'
  CHECK (dine_in_verification_mode IN ('standard', 'manual'));

ALTER TABLE public.orders
  ADD COLUMN dine_in_approval_status text
  CHECK (dine_in_approval_status IN ('pending', 'approved', 'rejected'));

CREATE OR REPLACE FUNCTION public.mark_manual_dine_in_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.delivery_method = 'dine_in' AND EXISTS (
    SELECT 1 FROM public.delivery_settings d
    WHERE d.restaurant_id = NEW.restaurant_id
      AND d.dine_in_verification_mode = 'manual'
  ) THEN
    NEW.dine_in_approval_status := 'pending';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER mark_manual_dine_in_order_before_insert
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.mark_manual_dine_in_order();

CREATE OR REPLACE FUNCTION public.enforce_manual_dine_in_approval()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.dine_in_approval_status = 'pending' THEN
    IF NEW.status = 'confirmed' AND OLD.status = 'pending' THEN
      NEW.dine_in_approval_status := 'approved';
    ELSIF NEW.status = 'cancelled' AND OLD.status = 'pending' THEN
      NEW.dine_in_approval_status := 'rejected';
    ELSIF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.dine_in_approval_status IS DISTINCT FROM OLD.dine_in_approval_status THEN
      RAISE EXCEPTION 'Cette commande sur place doit être validée ou refusée';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER enforce_manual_dine_in_approval_before_update
BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enforce_manual_dine_in_approval();

-- A request waiting for staff approval is absent from the payable bill.
CREATE OR REPLACE VIEW public.table_session_bills WITH (security_invoker = true) AS
SELECT s.id AS session_id, s.restaurant_id, s.table_id, s.status,
       s.opened_at, s.expires_at, s.paid_at,
       count(o.id) FILTER (WHERE o.status <> 'cancelled'
         AND o.dine_in_approval_status IS DISTINCT FROM 'pending') AS order_count,
       coalesce(s.settled_total, sum(o.total) FILTER (WHERE o.status <> 'cancelled'
         AND o.dine_in_approval_status IS DISTINCT FROM 'pending'), 0)::bigint AS total
FROM public.table_sessions s
LEFT JOIN public.orders o ON o.table_session_id = s.id
GROUP BY s.id;

CREATE OR REPLACE FUNCTION public.correct_manual_bill_on_settlement()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.status = 'paid' AND OLD.status <> 'paid' THEN
    IF EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.table_session_id = NEW.id AND o.dine_in_approval_status = 'pending'
    ) THEN
      RAISE EXCEPTION 'Validez ou refusez les commandes en attente avant l encaissement';
    END IF;
    NEW.settled_total := (
      SELECT coalesce(sum(o.total), 0) FROM public.orders o
      WHERE o.table_session_id = NEW.id AND o.status <> 'cancelled'
        AND o.dine_in_approval_status IS DISTINCT FROM 'pending'
    );
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER correct_manual_bill_on_settlement_before_update
BEFORE UPDATE ON public.table_sessions
FOR EACH ROW EXECUTE FUNCTION public.correct_manual_bill_on_settlement();
