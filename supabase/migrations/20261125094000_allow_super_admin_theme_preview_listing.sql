-- Public delivery URLs do not require an object SELECT policy, but a
-- super-admin needs SELECT to list existing previews and replace them safely.
DROP POLICY IF EXISTS theme_previews_select_super_admin ON storage.objects;
CREATE POLICY theme_previews_select_super_admin ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'theme-previews'
  AND public.is_legacy_super_admin()
);
