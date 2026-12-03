-- Keep command-mode settings complete for restaurants created before provisioning.
ALTER TABLE public.delivery_settings
  ADD COLUMN IF NOT EXISTS min_order_amount integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_fee integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS estimated_delivery_time integer DEFAULT 30,
  ADD COLUMN IF NOT EXISTS estimated_pickup_time integer DEFAULT 15;

INSERT INTO public.delivery_settings (
  restaurant_id,
  pickup_enabled,
  delivery_enabled,
  dine_in_enabled,
  min_order_amount,
  delivery_fee,
  estimated_delivery_time,
  estimated_pickup_time
)
SELECT
  restaurant.id,
  true,
  true,
  true,
  0,
  0,
  30,
  15
FROM public.restaurants AS restaurant
WHERE NOT EXISTS (
  SELECT 1
  FROM public.delivery_settings AS settings
  WHERE settings.restaurant_id = restaurant.id
)
ON CONFLICT (restaurant_id) DO NOTHING;

UPDATE public.delivery_settings
SET
  pickup_enabled = coalesce(pickup_enabled, true),
  delivery_enabled = coalesce(delivery_enabled, true),
  dine_in_enabled = coalesce(dine_in_enabled, true),
  min_order_amount = coalesce(min_order_amount, 0),
  delivery_fee = coalesce(delivery_fee, 0),
  estimated_delivery_time = coalesce(estimated_delivery_time, 30),
  estimated_pickup_time = coalesce(estimated_pickup_time, 15);

ALTER TABLE public.delivery_settings
  ALTER COLUMN pickup_enabled SET DEFAULT true,
  ALTER COLUMN pickup_enabled SET NOT NULL,
  ALTER COLUMN delivery_enabled SET DEFAULT true,
  ALTER COLUMN delivery_enabled SET NOT NULL,
  ALTER COLUMN dine_in_enabled SET DEFAULT true,
  ALTER COLUMN dine_in_enabled SET NOT NULL,
  ALTER COLUMN min_order_amount SET DEFAULT 0,
  ALTER COLUMN min_order_amount SET NOT NULL,
  ALTER COLUMN delivery_fee SET DEFAULT 0,
  ALTER COLUMN delivery_fee SET NOT NULL,
  ALTER COLUMN estimated_delivery_time SET DEFAULT 30,
  ALTER COLUMN estimated_delivery_time SET NOT NULL,
  ALTER COLUMN estimated_pickup_time SET DEFAULT 15,
  ALTER COLUMN estimated_pickup_time SET NOT NULL;
