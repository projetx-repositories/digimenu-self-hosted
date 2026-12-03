ALTER TABLE public.restaurants
  DROP CONSTRAINT IF EXISTS restaurants_client_theme_id_check;

ALTER TABLE public.restaurants
  ADD CONSTRAINT restaurants_client_theme_id_check
  CHECK (client_theme_id IN ('classic', 'express-red', 'cafe-peach'));

INSERT INTO public.client_theme_catalog (
  theme_id,
  label,
  description,
  preview_storage_path,
  preview_alt,
  status,
  display_order
)
VALUES (
  'cafe-peach',
  'Comptoir pêche',
  'Une commande avec navigation latérale, recherche et panier fixe.',
  'cafe-peach/commande-desktop.png',
  'Aperçu du thème Comptoir pêche sur la page de commande Sapidité',
  'published',
  30
)
ON CONFLICT (theme_id) DO UPDATE
SET
  label = EXCLUDED.label,
  description = EXCLUDED.description,
  preview_storage_path = EXCLUDED.preview_storage_path,
  preview_alt = EXCLUDED.preview_alt,
  status = EXCLUDED.status,
  display_order = EXCLUDED.display_order,
  updated_at = now();
