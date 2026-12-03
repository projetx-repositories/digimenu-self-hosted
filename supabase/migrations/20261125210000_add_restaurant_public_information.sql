ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS opening_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS facebook_url text,
  ADD COLUMN IF NOT EXISTS instagram_url text,
  ADD COLUMN IF NOT EXISTS google_maps_url text;

ALTER TABLE public.restaurants
  DROP CONSTRAINT IF EXISTS restaurants_opening_hours_object_check;

ALTER TABLE public.restaurants
  ADD CONSTRAINT restaurants_opening_hours_object_check
  CHECK (jsonb_typeof(opening_hours) = 'object');
