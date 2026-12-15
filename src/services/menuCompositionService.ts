import { supabase } from "@/integrations/supabase/client";
import type { MenuItemVariantGroup } from "@/features/menu-composition/types";
import * as variantService from "@/services/variantService";
import { logger } from "@/utils/logger";

interface PersistedGroup {
  id: string;
  menu_item_id: string;
  category: string;
  option_type: string;
  min_selections: number;
  max_selections: number;
  allows_customer_selection: boolean;
  display_order: number;
}

export interface SaveMenuItemVariantGroupInput {
  id?: string;
  menuItemId: string;
  category: string;
  optionType?: "composition" | "supplement";
  minSelections: number;
  maxSelections: number;
  allowsCustomerSelection: boolean;
  displayOrder: number;
}

function mapGroup(row: PersistedGroup): MenuItemVariantGroup {
  return {
    id: row.id,
    menuItemId: row.menu_item_id,
    category: row.category,
    optionType: row.option_type === "composition" ? "composition" : "supplement",
    minSelections: row.min_selections,
    maxSelections: row.max_selections,
    allowsCustomerSelection: row.allows_customer_selection,
    displayOrder: row.display_order,
    options: [],
  };
}

export async function getMenuItemComposition(menuItemId: string): Promise<MenuItemVariantGroup[]> {
  const [groupResult, links] = await Promise.all([
    supabase
      .from("menu_item_variant_groups")
      .select("*")
      .eq("menu_item_id", menuItemId)
      .order("display_order", { ascending: true }),
    variantService.getMenuItemVariants(menuItemId),
  ]);

  if (groupResult.error) {
    logger.error("Erreur lors du chargement des groupes de composition", {
      error: groupResult.error,
      menuItemId,
    });
    throw groupResult.error;
  }

  return (groupResult.data ?? []).map((row) => {
    const group = mapGroup(row);
    group.options = links
      .filter((link) => link.variant?.category === group.category && link.variant)
      .map((link) => ({
        linkId: link.id,
        variantId: link.variantId,
        name: link.variant!.name,
        price: link.variant!.price,
        category: link.variant!.category,
        imageUrl: link.variant!.imageUrl,
        isDefaultSelected: link.isDefaultSelected,
        displayOrder: link.displayOrder,
      }))
      .sort((a, b) => a.displayOrder - b.displayOrder);
    return group;
  });
}

export async function saveMenuItemVariantGroup(
  input: SaveMenuItemVariantGroupInput,
): Promise<MenuItemVariantGroup> {
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    menu_item_id: input.menuItemId,
    category: input.category.trim(),
    option_type: input.optionType ?? "supplement",
    min_selections: input.minSelections,
    max_selections: input.maxSelections,
    allows_customer_selection: input.allowsCustomerSelection,
    display_order: input.displayOrder,
  };
  const { data, error } = await supabase
    .from("menu_item_variant_groups")
    .upsert(payload, { onConflict: "menu_item_id,category" })
    .select()
    .single();

  if (error) {
    logger.error("Erreur lors de l'enregistrement du groupe de composition", { error, input });
    throw error;
  }

  return mapGroup(data);
}

export async function deleteMenuItemVariantGroup(groupId: string): Promise<void> {
  const { error } = await supabase.from("menu_item_variant_groups").delete().eq("id", groupId);
  if (error) {
    logger.error("Erreur lors de la suppression du groupe de composition", { error, groupId });
    throw error;
  }
}

export async function setMenuItemVariantDefaultSelection(
  linkId: string,
  isDefaultSelected: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("menu_item_variants")
    .update({ is_default_selected: isDefaultSelected })
    .eq("id", linkId);
  if (error) {
    logger.error("Erreur lors de la mise à jour de la composition par défaut", {
      error,
      linkId,
    });
    throw error;
  }
}
