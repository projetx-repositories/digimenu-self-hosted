ALTER TABLE public.restaurants
  ADD COLUMN client_theme_id text NOT NULL DEFAULT 'classic',
  ADD CONSTRAINT restaurants_client_theme_id_check CHECK (client_theme_id IN ('classic', 'express-red'));
