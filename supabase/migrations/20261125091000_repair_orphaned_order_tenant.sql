-- Repair the historical default tenant that received an order before it had an owner.
-- The transfer only runs when the source is still unmanaged and the target has a manager.
DO $$
DECLARE
  source_restaurant_id uuid;
  target_restaurant_id uuid;
BEGIN
  SELECT id INTO source_restaurant_id
  FROM public.restaurants
  WHERE slug = 'sapidite';

  SELECT id INTO target_restaurant_id
  FROM public.restaurants
  WHERE slug = 'resto';

  IF source_restaurant_id IS NULL OR target_restaurant_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.restaurant_members
    WHERE restaurant_id = source_restaurant_id
  ) AND EXISTS (
    SELECT 1
    FROM public.restaurant_members
    WHERE restaurant_id = target_restaurant_id
      AND role IN ('owner', 'admin')
  ) THEN
    UPDATE public.orders
    SET restaurant_id = target_restaurant_id
    WHERE restaurant_id = source_restaurant_id;
  END IF;
END;
$$;

-- A public restaurant without a manager must never receive new orders.
CREATE OR REPLACE FUNCTION public.ensure_order_restaurant_is_managed()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.restaurant_members
    WHERE restaurant_id = NEW.restaurant_id
      AND role IN ('owner', 'admin')
  ) THEN
    RAISE EXCEPTION 'Le restaurant doit avoir un administrateur avant de recevoir des commandes';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ensure_order_restaurant_is_managed_trigger ON public.orders;
CREATE TRIGGER ensure_order_restaurant_is_managed_trigger
BEFORE INSERT OR UPDATE OF restaurant_id ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.ensure_order_restaurant_is_managed();

REVOKE ALL ON FUNCTION public.ensure_order_restaurant_is_managed() FROM PUBLIC;
