ALTER TABLE public.restaurants
  ADD COLUMN client_theme_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD CONSTRAINT restaurants_client_theme_settings_object_check
    CHECK (jsonb_typeof(client_theme_settings) = 'object');
