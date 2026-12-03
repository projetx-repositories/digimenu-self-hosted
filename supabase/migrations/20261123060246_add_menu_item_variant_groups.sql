CREATE TABLE public.menu_item_variant_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  category text NOT NULL,
  min_selections smallint NOT NULL DEFAULT 0,
  max_selections smallint NOT NULL DEFAULT 1,
  allows_customer_selection boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT menu_item_variant_groups_item_category_key UNIQUE (menu_item_id, category),
  CONSTRAINT menu_item_variant_groups_category_check CHECK (length(trim(category)) > 0),
  CONSTRAINT menu_item_variant_groups_min_check CHECK (min_selections >= 0),
  CONSTRAINT menu_item_variant_groups_max_check CHECK (max_selections >= min_selections),
  CONSTRAINT menu_item_variant_groups_order_check CHECK (display_order >= 0)
);

ALTER TABLE public.menu_item_variants
  ADD COLUMN is_default_selected boolean NOT NULL DEFAULT false;

ALTER TABLE public.variants
  ADD COLUMN image_url text;

UPDATE public.menu_item_variants
SET is_default_selected = is_required
WHERE is_required;

INSERT INTO public.menu_item_variant_groups (
  menu_item_id,
  category,
  min_selections,
  max_selections,
  allows_customer_selection,
  display_order
)
SELECT
  link.menu_item_id,
  variant.category,
  CASE WHEN bool_or(link.is_required) THEN 1 ELSE 0 END,
  count(*)::smallint,
  false,
  min(link.display_order)
FROM public.menu_item_variants link
JOIN public.variants variant ON variant.id = link.variant_id
GROUP BY link.menu_item_id, variant.category
ON CONFLICT (menu_item_id, category) DO NOTHING;

CREATE OR REPLACE FUNCTION public.ensure_menu_item_variant_group()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  variant_category text;
BEGIN
  SELECT variant.category
  INTO variant_category
  FROM public.variants variant
  WHERE variant.id = NEW.variant_id;

  IF variant_category IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.menu_item_variant_groups (
    menu_item_id,
    category,
    min_selections,
    max_selections,
    allows_customer_selection,
    display_order
  )
  VALUES (
    NEW.menu_item_id,
    variant_category,
    CASE WHEN NEW.is_required THEN 1 ELSE 0 END,
    1,
    false,
    NEW.display_order
  )
  ON CONFLICT (menu_item_id, category) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER ensure_menu_item_variant_group
AFTER INSERT ON public.menu_item_variants
FOR EACH ROW
EXECUTE FUNCTION public.ensure_menu_item_variant_group();

CREATE INDEX idx_menu_item_variant_groups_item_order
  ON public.menu_item_variant_groups(menu_item_id, display_order);

ALTER TABLE public.menu_item_variant_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY menu_item_variant_groups_select
ON public.menu_item_variant_groups
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.restaurants restaurant ON restaurant.id = item.restaurant_id
    WHERE item.id = menu_item_variant_groups.menu_item_id
      AND (
        public.is_restaurant_member(item.restaurant_id)
        OR (item.is_available AND restaurant.is_published)
      )
  )
);

CREATE POLICY menu_item_variant_groups_insert
ON public.menu_item_variant_groups
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_variant_groups.menu_item_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);

CREATE POLICY menu_item_variant_groups_update
ON public.menu_item_variant_groups
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_variant_groups.menu_item_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_variant_groups.menu_item_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);

CREATE POLICY menu_item_variant_groups_delete
ON public.menu_item_variant_groups
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_variant_groups.menu_item_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);

GRANT SELECT ON public.menu_item_variant_groups TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.menu_item_variant_groups TO authenticated;
