CREATE TABLE public.menu_item_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  recommended_menu_item_id uuid NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  display_order smallint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT menu_item_recommendations_distinct_check
    CHECK (menu_item_id <> recommended_menu_item_id),
  CONSTRAINT menu_item_recommendations_order_check
    CHECK (display_order BETWEEN 0 AND 3),
  CONSTRAINT menu_item_recommendations_pair_key
    UNIQUE (menu_item_id, recommended_menu_item_id),
  CONSTRAINT menu_item_recommendations_position_key
    UNIQUE (menu_item_id, display_order)
);

CREATE INDEX idx_menu_item_recommendations_target
  ON public.menu_item_recommendations(recommended_menu_item_id);

CREATE OR REPLACE FUNCTION public.validate_menu_item_recommendation_tenant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  source_restaurant_id uuid;
  recommended_restaurant_id uuid;
BEGIN
  SELECT item.restaurant_id
  INTO source_restaurant_id
  FROM public.menu_items item
  WHERE item.id = NEW.menu_item_id;

  SELECT recommended.restaurant_id
  INTO recommended_restaurant_id
  FROM public.menu_items recommended
  WHERE recommended.id = NEW.recommended_menu_item_id;

  IF source_restaurant_id IS NULL
     OR recommended_restaurant_id IS NULL
     OR source_restaurant_id <> recommended_restaurant_id THEN
    RAISE EXCEPTION 'Recommended items must belong to the same restaurant';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER validate_menu_item_recommendation_tenant
BEFORE INSERT OR UPDATE ON public.menu_item_recommendations
FOR EACH ROW
EXECUTE FUNCTION public.validate_menu_item_recommendation_tenant();

ALTER TABLE public.menu_item_recommendations ENABLE ROW LEVEL SECURITY;

CREATE POLICY menu_item_recommendations_select
ON public.menu_item_recommendations
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.menu_items recommended
      ON recommended.id = menu_item_recommendations.recommended_menu_item_id
    JOIN public.restaurants restaurant ON restaurant.id = item.restaurant_id
    WHERE item.id = menu_item_recommendations.menu_item_id
      AND item.restaurant_id = recommended.restaurant_id
      AND (
        public.is_restaurant_member(item.restaurant_id)
        OR (item.is_available AND recommended.is_available AND restaurant.is_published)
      )
  )
);

CREATE POLICY menu_item_recommendations_insert
ON public.menu_item_recommendations
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.menu_items recommended
      ON recommended.id = menu_item_recommendations.recommended_menu_item_id
    WHERE item.id = menu_item_recommendations.menu_item_id
      AND item.restaurant_id = recommended.restaurant_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);

CREATE POLICY menu_item_recommendations_update
ON public.menu_item_recommendations
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_recommendations.menu_item_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.menu_items recommended
      ON recommended.id = menu_item_recommendations.recommended_menu_item_id
    WHERE item.id = menu_item_recommendations.menu_item_id
      AND item.restaurant_id = recommended.restaurant_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);

CREATE POLICY menu_item_recommendations_delete
ON public.menu_item_recommendations
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.menu_items item
    WHERE item.id = menu_item_recommendations.menu_item_id
      AND public.can_manage_restaurant(item.restaurant_id)
  )
);

GRANT SELECT ON public.menu_item_recommendations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.menu_item_recommendations TO authenticated;
