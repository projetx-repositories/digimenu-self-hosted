import type { MenuItem } from "@/components/menu/MenuItemCard";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/utils/logger";

export interface MenuItemRecommendation {
  id: string;
  menuItemId: string;
  recommendedMenuItemId: string;
  displayOrder: number;
  item: MenuItem;
}

interface RecommendationRow {
  id: string;
  menu_item_id: string;
  recommended_menu_item_id: string;
  display_order: number;
  recommended: {
    id: string;
    restaurant_id: string;
    category_id: string | null;
    name: string;
    description: string | null;
    price: number;
    image_url: string | null;
    is_signature: boolean;
  } | null;
}

export async function getRecommendations(menuItemId: string): Promise<MenuItemRecommendation[]> {
  const { data, error } = await supabase
    .from("menu_item_recommendations")
    .select(`
      id,
      menu_item_id,
      recommended_menu_item_id,
      display_order,
      recommended:menu_items!menu_item_recommendations_recommended_menu_item_id_fkey(
        id, restaurant_id, category_id, name, description, price, image_url, is_signature
      )
    `)
    .eq("menu_item_id", menuItemId)
    .order("display_order", { ascending: true });

  if (error) {
    logger.error("Erreur lors du chargement des accompagnements recommandés", { error, menuItemId });
    throw error;
  }

  return ((data ?? []) as unknown as RecommendationRow[]).flatMap((row) => {
    if (!row.recommended) return [];
    return [{
      id: row.id,
      menuItemId: row.menu_item_id,
      recommendedMenuItemId: row.recommended_menu_item_id,
      displayOrder: row.display_order,
      item: {
        id: row.recommended.id,
        name: row.recommended.name,
        description: row.recommended.description ?? "",
        price: row.recommended.price,
        image: row.recommended.image_url ?? "",
        categoryId: row.recommended.category_id ?? "",
        restaurant_id: row.recommended.restaurant_id,
        is_signature: row.recommended.is_signature,
      },
    }];
  });
}

export async function replaceRecommendations(
  menuItemId: string,
  recommendedMenuItemIds: string[],
): Promise<void> {
  const uniqueIds = Array.from(new Set(recommendedMenuItemIds))
    .filter((id) => id !== menuItemId)
    .slice(0, 4);

  const { error: deleteError } = await supabase
    .from("menu_item_recommendations")
    .delete()
    .eq("menu_item_id", menuItemId);
  if (deleteError) {
    logger.error("Erreur lors du remplacement des accompagnements recommandés", {
      error: deleteError,
      menuItemId,
    });
    throw deleteError;
  }

  if (uniqueIds.length === 0) return;

  const { error: insertError } = await supabase.from("menu_item_recommendations").insert(
    uniqueIds.map((recommendedMenuItemId, displayOrder) => ({
      menu_item_id: menuItemId,
      recommended_menu_item_id: recommendedMenuItemId,
      display_order: displayOrder,
    })),
  );
  if (insertError) {
    logger.error("Erreur lors de l'enregistrement des accompagnements recommandés", {
      error: insertError,
      menuItemId,
    });
    throw insertError;
  }
}
