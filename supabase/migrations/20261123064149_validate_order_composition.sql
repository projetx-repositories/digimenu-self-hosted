CREATE OR REPLACE FUNCTION public.validate_order_item_composition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  selected_variant_ids uuid[] := ARRAY[]::uuid[];
  selected_variant jsonb;
  composition_group public.menu_item_variant_groups%ROWTYPE;
  selected_count integer;
  default_count integer;
BEGIN
  IF NEW.menu_item_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF jsonb_typeof(coalesce(NEW.selected_variants, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'Composition de plat invalide';
  END IF;

  FOR selected_variant IN
    SELECT value FROM jsonb_array_elements(coalesce(NEW.selected_variants, '[]'::jsonb))
  LOOP
    BEGIN
      selected_variant_ids := array_append(
        selected_variant_ids,
        (selected_variant ->> 'variantId')::uuid
      );
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'Composition de plat invalide';
    END;
  END LOOP;

  FOR composition_group IN
    SELECT *
    FROM public.menu_item_variant_groups
    WHERE menu_item_id = NEW.menu_item_id
    ORDER BY display_order, category
  LOOP
    SELECT count(*)::integer
    INTO selected_count
    FROM public.menu_item_variants link
    JOIN public.variants variant ON variant.id = link.variant_id
    WHERE link.menu_item_id = NEW.menu_item_id
      AND variant.category = composition_group.category
      AND link.variant_id = ANY(selected_variant_ids);

    IF composition_group.allows_customer_selection THEN
      IF selected_count < composition_group.min_selections THEN
        RAISE EXCEPTION 'Composition obligatoire manquante pour %', composition_group.category;
      END IF;
      IF selected_count > composition_group.max_selections THEN
        RAISE EXCEPTION 'Trop de choix pour %', composition_group.category;
      END IF;
    ELSE
      SELECT count(*)::integer
      INTO default_count
      FROM public.menu_item_variants link
      JOIN public.variants variant ON variant.id = link.variant_id
      WHERE link.menu_item_id = NEW.menu_item_id
        AND variant.category = composition_group.category
        AND link.is_default_selected;

      IF default_count < composition_group.min_selections
         OR default_count > composition_group.max_selections THEN
        RAISE EXCEPTION 'Composition verrouillee incoherente pour %', composition_group.category;
      END IF;

      IF selected_count <> default_count
         OR EXISTS (
           SELECT 1
           FROM public.menu_item_variants link
           JOIN public.variants variant ON variant.id = link.variant_id
           WHERE link.menu_item_id = NEW.menu_item_id
             AND variant.category = composition_group.category
             AND link.variant_id = ANY(selected_variant_ids)
             AND NOT link.is_default_selected
         )
         OR EXISTS (
           SELECT 1
           FROM public.menu_item_variants link
           JOIN public.variants variant ON variant.id = link.variant_id
           WHERE link.menu_item_id = NEW.menu_item_id
             AND variant.category = composition_group.category
             AND link.is_default_selected
             AND NOT (link.variant_id = ANY(selected_variant_ids))
         ) THEN
        RAISE EXCEPTION 'La composition % ne peut pas etre modifiee', composition_group.category;
      END IF;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_order_item_composition ON public.order_items;
CREATE TRIGGER validate_order_item_composition
BEFORE INSERT OR UPDATE OF selected_variants, menu_item_id
ON public.order_items
FOR EACH ROW
EXECUTE FUNCTION public.validate_order_item_composition();

COMMENT ON FUNCTION public.validate_order_item_composition()
IS 'Enforces per-dish composition groups before an order item is stored.';
