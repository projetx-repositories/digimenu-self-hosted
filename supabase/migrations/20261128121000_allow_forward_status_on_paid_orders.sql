-- Let legacy paid sessions finish orders that were left in progress while
-- preserving the settled amount and preventing cancellation or regressions.
CREATE OR REPLACE FUNCTION public.protect_paid_table_bill()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.table_sessions s
    WHERE s.id = OLD.table_session_id AND s.status = 'paid'
  ) THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Commande d une addition encaissée non supprimable';
    END IF;

    IF NEW.total IS DISTINCT FROM OLD.total
       OR NEW.table_session_id IS DISTINCT FROM OLD.table_session_id THEN
      RAISE EXCEPTION 'Addition déjà encaissée';
    END IF;

    IF NEW.status = 'cancelled'
       OR (NEW.status IS DISTINCT FROM OLD.status AND NOT (
         (OLD.status = 'pending' AND NEW.status = 'confirmed')
         OR (OLD.status = 'confirmed' AND NEW.status = 'preparing')
         OR (OLD.status = 'preparing' AND NEW.status = 'ready')
         OR (OLD.status = 'ready' AND NEW.status = 'completed')
       )) THEN
      RAISE EXCEPTION 'Addition déjà encaissée';
    END IF;
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
