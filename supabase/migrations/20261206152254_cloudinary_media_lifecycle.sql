-- Server-owned Cloudinary registry. Browser clients cannot register or delete assets.
CREATE TABLE public.managed_cloudinary_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id),
  cloud_name text NOT NULL,
  public_id text NOT NULL,
  url text UNIQUE,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'ready', 'deleting', 'deleted')),
  cleanup_after timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cloud_name, public_id)
);
ALTER TABLE public.managed_cloudinary_media ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.managed_cloudinary_media FROM anon, authenticated;
GRANT ALL ON public.managed_cloudinary_media TO service_role;
CREATE INDEX managed_cloudinary_cleanup_idx ON public.managed_cloudinary_media(cleanup_after)
  WHERE state <> 'deleted';

CREATE FUNCTION public.track_managed_cloudinary_reference() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE old_url text; new_url text; asset public.managed_cloudinary_media;
BEGIN
  IF TG_OP <> 'INSERT' THEN old_url := to_jsonb(OLD)->>TG_ARGV[0]; END IF;
  IF TG_OP <> 'DELETE' THEN new_url := to_jsonb(NEW)->>TG_ARGV[0]; END IF;
  IF new_url IS NOT DISTINCT FROM old_url THEN RETURN NULL; END IF;
  IF new_url IS NOT NULL THEN
    SELECT * INTO asset FROM public.managed_cloudinary_media WHERE url = new_url FOR UPDATE;
    IF FOUND THEN
      IF asset.state <> 'ready' OR asset.restaurant_id <>
        (to_jsonb(NEW)->>CASE WHEN TG_TABLE_NAME = 'restaurants' THEN 'id' ELSE 'restaurant_id' END)::uuid THEN
        RAISE EXCEPTION 'Image indisponible ou appartenant à un autre restaurant';
      END IF;
    END IF;
  END IF;
  IF old_url IS NOT NULL THEN
    UPDATE public.managed_cloudinary_media SET cleanup_after = now()
    WHERE url = old_url AND state = 'ready';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.track_managed_cloudinary_reference() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER menu_cloudinary_reference AFTER INSERT OR UPDATE OR DELETE ON public.menu_items
FOR EACH ROW EXECUTE FUNCTION public.track_managed_cloudinary_reference('image_url');
CREATE TRIGGER variant_cloudinary_reference AFTER INSERT OR UPDATE OR DELETE ON public.variants
FOR EACH ROW EXECUTE FUNCTION public.track_managed_cloudinary_reference('image_url');
CREATE TRIGGER branding_cloudinary_reference AFTER INSERT OR UPDATE OR DELETE ON public.restaurants
FOR EACH ROW EXECUTE FUNCTION public.track_managed_cloudinary_reference('logo_url');

CREATE FUNCTION public.claim_cloudinary_cleanup(p_restaurant_id uuid DEFAULT NULL)
RETURNS SETOF public.managed_cloudinary_media
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  RETURN QUERY
  WITH candidates AS (
    SELECT m.id FROM public.managed_cloudinary_media m
    WHERE m.state <> 'deleted' AND m.cleanup_after <= now()
      AND (p_restaurant_id IS NULL OR m.restaurant_id = p_restaurant_id)
      AND NOT EXISTS (SELECT 1 FROM public.menu_items i WHERE i.image_url = m.url)
      AND NOT EXISTS (SELECT 1 FROM public.variants v WHERE v.image_url = m.url)
      AND NOT EXISTS (SELECT 1 FROM public.restaurants r WHERE r.logo_url = m.url)
    ORDER BY m.cleanup_after LIMIT 25 FOR UPDATE OF m SKIP LOCKED
  ) UPDATE public.managed_cloudinary_media m
    SET state = 'deleting', cleanup_after = now() + interval '5 minutes'
    FROM candidates c WHERE m.id = c.id RETURNING m.*;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_cloudinary_cleanup(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_cloudinary_cleanup(uuid) TO service_role;

-- Configure both Vault secrets during deployment. No token is embedded in cron text.
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
SELECT cron.schedule('cloudinary-media-cleanup', '*/5 * * * *', $job$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cloudinary_media_endpoint' LIMIT 1),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
      'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cloudinary_cleanup_token' LIMIT 1)),
    body := '{}'::jsonb
  ) WHERE EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'cloudinary_media_endpoint')
    AND EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'cloudinary_cleanup_token');
$job$);
