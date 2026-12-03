-- Restaurant public-page configuration: tenant-private drafts and public publications.
-- Templates are rendered and validated by the application; this migration enforces
-- tenant ownership, optimistic concurrency and the public/private data boundary.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

CREATE TABLE IF NOT EXISTS public.restaurant_page_drafts (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  template_id text NOT NULL DEFAULT 'bistro',
  template_version integer NOT NULL DEFAULT 1,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  revision integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_page_drafts_template_check
    CHECK (template_id IN ('bistro', 'quick-service', 'minimal')),
  CONSTRAINT restaurant_page_drafts_template_version_check
    CHECK (template_version = 1),
  CONSTRAINT restaurant_page_drafts_config_object_check
    CHECK (jsonb_typeof(config) = 'object'),
  CONSTRAINT restaurant_page_drafts_config_size_check
    CHECK (octet_length(config::text) <= 65536),
  CONSTRAINT restaurant_page_drafts_revision_check
    CHECK (revision >= 0)
);

CREATE TABLE IF NOT EXISTS public.restaurant_page_publications (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  template_id text NOT NULL,
  template_version integer NOT NULL,
  config jsonb NOT NULL,
  source_revision integer NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_page_publications_template_check
    CHECK (template_id IN ('bistro', 'quick-service', 'minimal')),
  CONSTRAINT restaurant_page_publications_template_version_check
    CHECK (template_version = 1),
  CONSTRAINT restaurant_page_publications_config_object_check
    CHECK (jsonb_typeof(config) = 'object'),
  CONSTRAINT restaurant_page_publications_config_size_check
    CHECK (octet_length(config::text) <= 65536),
  CONSTRAINT restaurant_page_publications_source_revision_check
    CHECK (source_revision > 0)
);

ALTER TABLE public.restaurant_page_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_page_publications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.restaurant_page_drafts FROM anon, authenticated;
REVOKE ALL ON TABLE public.restaurant_page_publications FROM anon, authenticated;
GRANT SELECT ON TABLE public.restaurant_page_drafts TO authenticated;
GRANT SELECT ON TABLE public.restaurant_page_publications TO anon, authenticated;

DROP POLICY IF EXISTS restaurant_page_drafts_select ON public.restaurant_page_drafts;
CREATE POLICY restaurant_page_drafts_select ON public.restaurant_page_drafts
FOR SELECT TO authenticated
USING (public.can_manage_restaurant(restaurant_id));

DROP POLICY IF EXISTS restaurant_page_publications_select ON public.restaurant_page_publications;
CREATE POLICY restaurant_page_publications_select ON public.restaurant_page_publications
FOR SELECT TO anon, authenticated
USING (
  public.is_restaurant_member(restaurant_id)
  OR EXISTS (
    SELECT 1
    FROM public.restaurants AS restaurant
    WHERE restaurant.id = restaurant_page_publications.restaurant_id
      AND restaurant.is_published = true
  )
);

DROP TRIGGER IF EXISTS restaurant_page_drafts_updated_at ON public.restaurant_page_drafts;
CREATE TRIGGER restaurant_page_drafts_updated_at
BEFORE UPDATE ON public.restaurant_page_drafts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION private.save_restaurant_page_draft(
  p_restaurant_id uuid,
  p_template_id text,
  p_template_version integer,
  p_config jsonb,
  p_expected_revision integer
)
RETURNS public.restaurant_page_drafts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_draft public.restaurant_page_drafts;
BEGIN
  IF auth.uid() IS NULL OR NOT public.can_manage_restaurant(p_restaurant_id) THEN
    RAISE EXCEPTION 'Acces non autorise a la personnalisation du restaurant';
  END IF;

  IF p_template_id NOT IN ('bistro', 'quick-service', 'minimal') OR p_template_version <> 1 THEN
    RAISE EXCEPTION 'Template de vitrine invalide';
  END IF;

  IF jsonb_typeof(p_config) IS DISTINCT FROM 'object' OR octet_length(p_config::text) > 65536 THEN
    RAISE EXCEPTION 'Configuration de vitrine invalide';
  END IF;

  IF p_expected_revision < 0 THEN
    RAISE EXCEPTION 'Revision de brouillon invalide';
  END IF;

  INSERT INTO public.restaurant_page_drafts (
    restaurant_id,
    template_id,
    template_version,
    config,
    revision
  )
  VALUES (
    p_restaurant_id,
    p_template_id,
    p_template_version,
    p_config,
    1
  )
  ON CONFLICT (restaurant_id) DO UPDATE
  SET
    template_id = EXCLUDED.template_id,
    template_version = EXCLUDED.template_version,
    config = EXCLUDED.config,
    revision = public.restaurant_page_drafts.revision + 1
  WHERE public.restaurant_page_drafts.revision = p_expected_revision
  RETURNING * INTO v_draft;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conflit de version du brouillon';
  END IF;

  RETURN v_draft;
END;
$$;

CREATE OR REPLACE FUNCTION private.publish_restaurant_page_config(
  p_restaurant_id uuid,
  p_expected_revision integer
)
RETURNS public.restaurant_page_publications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_draft public.restaurant_page_drafts;
  v_publication public.restaurant_page_publications;
BEGIN
  IF auth.uid() IS NULL OR NOT public.can_manage_restaurant(p_restaurant_id) THEN
    RAISE EXCEPTION 'Acces non autorise a la personnalisation du restaurant';
  END IF;

  SELECT * INTO v_draft
  FROM public.restaurant_page_drafts
  WHERE restaurant_id = p_restaurant_id
    AND revision = p_expected_revision;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conflit de version du brouillon';
  END IF;

  INSERT INTO public.restaurant_page_publications (
    restaurant_id,
    template_id,
    template_version,
    config,
    source_revision,
    published_at
  )
  VALUES (
    v_draft.restaurant_id,
    v_draft.template_id,
    v_draft.template_version,
    v_draft.config,
    v_draft.revision,
    now()
  )
  ON CONFLICT (restaurant_id) DO UPDATE
  SET
    template_id = EXCLUDED.template_id,
    template_version = EXCLUDED.template_version,
    config = EXCLUDED.config,
    source_revision = EXCLUDED.source_revision,
    published_at = EXCLUDED.published_at
  RETURNING * INTO v_publication;

  RETURN v_publication;
END;
$$;

-- Public wrappers are SECURITY INVOKER. The privileged implementations remain
-- in the non-exposed private schema and re-check the caller's tenant rights.
CREATE OR REPLACE FUNCTION public.save_restaurant_page_draft(
  p_restaurant_id uuid,
  p_template_id text,
  p_template_version integer,
  p_config jsonb,
  p_expected_revision integer
)
RETURNS public.restaurant_page_drafts
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.save_restaurant_page_draft(
    p_restaurant_id,
    p_template_id,
    p_template_version,
    p_config,
    p_expected_revision
  );
$$;

CREATE OR REPLACE FUNCTION public.publish_restaurant_page_config(
  p_restaurant_id uuid,
  p_expected_revision integer
)
RETURNS public.restaurant_page_publications
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.publish_restaurant_page_config(
    p_restaurant_id,
    p_expected_revision
  );
$$;

REVOKE ALL ON FUNCTION private.save_restaurant_page_draft(uuid, text, integer, jsonb, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.publish_restaurant_page_config(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_restaurant_page_draft(uuid, text, integer, jsonb, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_restaurant_page_config(uuid, integer) FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.save_restaurant_page_draft(uuid, text, integer, jsonb, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.publish_restaurant_page_config(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_restaurant_page_draft(uuid, text, integer, jsonb, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_restaurant_page_config(uuid, integer) TO authenticated;
