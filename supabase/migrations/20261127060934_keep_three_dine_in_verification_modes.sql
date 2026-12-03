-- The three supported on-site checks are manual approval, a rotating QR,
-- and a restaurant perimeter. Existing standard settings become manual.
ALTER TABLE public.delivery_settings
  ALTER COLUMN dine_in_verification_mode SET DEFAULT 'manual';

UPDATE public.delivery_settings
SET dine_in_verification_mode = 'manual'
WHERE dine_in_verification_mode = 'standard';

ALTER TABLE public.delivery_settings
  DROP CONSTRAINT IF EXISTS delivery_settings_dine_in_verification_mode_check;

ALTER TABLE public.delivery_settings
  ADD CONSTRAINT delivery_settings_dine_in_verification_mode_check
  CHECK (dine_in_verification_mode IN ('manual', 'rotating_qr', 'geofence'));
