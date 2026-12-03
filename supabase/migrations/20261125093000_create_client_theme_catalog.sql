-- Centrally managed metadata for the client-theme renderers that exist in this app.
-- A catalog entry is presentation metadata only: it never enables an unknown renderer.

CREATE TABLE IF NOT EXISTS public.client_theme_catalog (
  theme_id text PRIMARY KEY,
  label text NOT NULL,
  description text NOT NULL DEFAULT '',
  preview_storage_path text,
  preview_alt text,
  status text NOT NULL DEFAULT 'published',
  display_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_theme_catalog_status_check CHECK (status IN ('published', 'archived')),
  CONSTRAINT client_theme_catalog_display_order_check CHECK (display_order >= 0)
);

CREATE INDEX IF NOT EXISTS client_theme_catalog_status_display_order_idx
  ON public.client_theme_catalog (status, display_order);

DROP TRIGGER IF EXISTS client_theme_catalog_updated_at ON public.client_theme_catalog;
CREATE TRIGGER client_theme_catalog_updated_at
BEFORE UPDATE ON public.client_theme_catalog
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.client_theme_catalog ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_theme_catalog TO authenticated;

DROP POLICY IF EXISTS client_theme_catalog_select_published ON public.client_theme_catalog;
CREATE POLICY client_theme_catalog_select_published ON public.client_theme_catalog
FOR SELECT TO authenticated
USING (status = 'published');

DROP POLICY IF EXISTS client_theme_catalog_select_super_admin ON public.client_theme_catalog;
CREATE POLICY client_theme_catalog_select_super_admin ON public.client_theme_catalog
FOR SELECT TO authenticated
USING (public.is_legacy_super_admin());

DROP POLICY IF EXISTS client_theme_catalog_insert_super_admin ON public.client_theme_catalog;
CREATE POLICY client_theme_catalog_insert_super_admin ON public.client_theme_catalog
FOR INSERT TO authenticated
WITH CHECK (public.is_legacy_super_admin());

DROP POLICY IF EXISTS client_theme_catalog_update_super_admin ON public.client_theme_catalog;
CREATE POLICY client_theme_catalog_update_super_admin ON public.client_theme_catalog
FOR UPDATE TO authenticated
USING (public.is_legacy_super_admin())
WITH CHECK (public.is_legacy_super_admin());

DROP POLICY IF EXISTS client_theme_catalog_delete_super_admin ON public.client_theme_catalog;
CREATE POLICY client_theme_catalog_delete_super_admin ON public.client_theme_catalog
FOR DELETE TO authenticated
USING (public.is_legacy_super_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'theme-previews',
  'theme-previews',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public URLs may serve non-sensitive screenshots. Listing, upload, replacement
-- and deletion remain RLS-protected operations on storage.objects.
DROP POLICY IF EXISTS theme_previews_insert_super_admin ON storage.objects;
CREATE POLICY theme_previews_insert_super_admin ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'theme-previews'
  AND public.is_legacy_super_admin()
);

DROP POLICY IF EXISTS theme_previews_update_super_admin ON storage.objects;
CREATE POLICY theme_previews_update_super_admin ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'theme-previews'
  AND public.is_legacy_super_admin()
)
WITH CHECK (
  bucket_id = 'theme-previews'
  AND public.is_legacy_super_admin()
);

DROP POLICY IF EXISTS theme_previews_delete_super_admin ON storage.objects;
CREATE POLICY theme_previews_delete_super_admin ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'theme-previews'
  AND public.is_legacy_super_admin()
);

INSERT INTO public.client_theme_catalog (
  theme_id,
  label,
  description,
  preview_storage_path,
  preview_alt,
  status,
  display_order
)
VALUES
  (
    'classic',
    'Classique',
    'Une présentation claire et éditoriale pour votre menu en ligne.',
    'classic/commande-desktop.png',
    'Capture de la page Commande avec le thème Classique.',
    'published',
    10
  ),
  (
    'express-red',
    'Express',
    'Une expérience de commande immersive inspirée des services de livraison.',
    'express-red/commande-desktop.png',
    'Capture de la page Commande avec le thème Express.',
    'published',
    20
  )
ON CONFLICT (theme_id) DO UPDATE
SET
  label = EXCLUDED.label,
  description = EXCLUDED.description,
  preview_storage_path = EXCLUDED.preview_storage_path,
  preview_alt = EXCLUDED.preview_alt,
  status = EXCLUDED.status,
  display_order = EXCLUDED.display_order;
