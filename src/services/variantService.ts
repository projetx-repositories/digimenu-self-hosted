import type { TablesInsert } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { Variant, MenuItemVariant } from "@/types/variant";
import { logger } from "@/utils/logger";
import { requestMediaCleanup } from "@/services/mediaStorageService";

async function resolveRestaurantId(providedId?: unknown): Promise<string | null> {
  if (typeof providedId === 'string' && providedId.trim().length > 0) {
    return providedId.trim();
  }

  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase
        .from('restaurant_members')
        .select('restaurant_id')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();

      if (data?.restaurant_id) return data.restaurant_id;
    }
  } catch (e) {
    // ignore
  }

  try {
    const { data: rest } = await supabase
      .from('restaurants')
      .select('id')
      .limit(1)
      .maybeSingle();
    return rest?.id ?? null;
  } catch {
    return null;
  }
}

export async function getVariants(restaurantId?: unknown): Promise<Variant[]> {
  const targetId = typeof restaurantId === 'string' && restaurantId.trim().length > 0
    ? restaurantId.trim()
    : await resolveRestaurantId(restaurantId);

  let query = supabase
    .from('variants')
    .select('*')
    .order('category', { ascending: true })
    .order('name', { ascending: true });

  if (targetId) {
    query = query.eq('restaurant_id', targetId);
  }
  
  const { data, error } = await query;
  
  if (error) {
    logger.error("Erreur lors de la récupération des variants", { error });
    throw error;
  }
  
  return (data || []).map(item => ({
    id: item.id,
    name: item.name,
    price: item.price,
    category: item.category,
    imageUrl: item.image_url,
    createdAt: item.created_at
  }));
}

export async function createVariant(variant: Omit<Variant, "id" | "createdAt">, restaurantId?: unknown): Promise<Variant> {
  const targetId = typeof restaurantId === 'string' && restaurantId.trim().length > 0
    ? restaurantId.trim()
    : await resolveRestaurantId(restaurantId);

  if (!targetId) throw new Error("Restaurant introuvable.");
  const payload: TablesInsert<"variants"> = {
    restaurant_id: targetId,
    name: variant.name,
    price: variant.price,
    category: variant.category,
    image_url: variant.imageUrl ?? null
  };

  const { data, error } = await supabase
    .from('variants')
    .insert(payload)
    .select()
    .single();
  
  if (error) {
    logger.error("Erreur lors de la création du variant", { error, variant });
    throw error;
  }
  
  return {
    id: data.id,
    name: data.name,
    price: data.price,
    category: data.category,
    imageUrl: data.image_url,
    createdAt: data.created_at
  };
}

export async function updateVariant(variant: Variant): Promise<Variant> {
  const { data: previous, error: previousError } = await supabase
    .from('variants')
    .select('image_url, restaurant_id')
    .eq('id', variant.id)
    .maybeSingle();
  if (previousError) throw previousError;

  const { data, error } = await supabase
    .from('variants')
    .update({
      name: variant.name,
      price: variant.price,
      category: variant.category,
      image_url: variant.imageUrl ?? null
    })
    .eq('id', variant.id)
    .select()
    .single();
  
  if (error) {
    logger.error("Erreur lors de la mise à jour du variant", { error, variantId: variant.id });
    throw error;
  }

  if (previous?.image_url && previous.image_url !== data.image_url) {
    void requestMediaCleanup(previous.restaurant_id, previous.image_url);
  }
  
  return {
    id: data.id,
    name: data.name,
    price: data.price,
    category: data.category,
    imageUrl: data.image_url,
    createdAt: data.created_at
  };
}

export async function deleteVariant(id: string): Promise<void> {
  const { data: previous, error: previousError } = await supabase
    .from('variants')
    .select('image_url, restaurant_id')
    .eq('id', id)
    .maybeSingle();
  if (previousError) throw previousError;

  const { error } = await supabase
    .from('variants')
    .delete()
    .eq('id', id);
  
  if (error) {
    logger.error("Erreur lors de la suppression du variant", { error, variantId: id });
    throw error;
  }
  if (previous?.image_url) void requestMediaCleanup(previous.restaurant_id, previous.image_url);
}

export async function getMenuItemVariants(menuItemId: string): Promise<MenuItemVariant[]> {
  const { data, error } = await supabase
    .from('menu_item_variants')
    .select(`
      *,
      variant:variants(*)
    `)
    .eq('menu_item_id', menuItemId);
  
  if (error) {
    logger.error("Erreur lors de la récupération des variants du plat", { error, menuItemId });
    throw error;
  }
  
  return (data || []).map(item => ({
    id: item.id,
    menuItemId: item.menu_item_id,
    variantId: item.variant_id,
    isRequired: item.is_required,
    isDefaultSelected: item.is_default_selected,
    displayOrder: item.display_order ?? 0,
    variant: item.variant ? {
      id: item.variant.id,
      name: item.variant.name,
      price: item.variant.price,
      category: item.variant.category,
      imageUrl: item.variant.image_url,
      createdAt: item.variant.created_at
    } : undefined
  })).sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function addVariantToMenuItem(
  menuItemId: string,
  variantId: string,
  isRequired: boolean = false,
  isDefaultSelected: boolean = isRequired,
): Promise<MenuItemVariant> {
  const { data, error } = await supabase
    .from('menu_item_variants')
    .insert({
      menu_item_id: menuItemId,
      variant_id: variantId,
      is_required: isRequired,
      is_default_selected: isDefaultSelected,
    })
    .select()
    .single();
  
  if (error) {
    logger.error("Erreur lors de l'ajout du variant au plat", { error, menuItemId, variantId });
    throw error;
  }
  
  return {
    id: data.id,
    menuItemId: data.menu_item_id,
    variantId: data.variant_id,
    isRequired: data.is_required,
    isDefaultSelected: data.is_default_selected,
    displayOrder: data.display_order ?? 0
  };
}

export async function removeVariantFromMenuItem(menuItemVariantId: string): Promise<void> {
  const { error } = await supabase
    .from('menu_item_variants')
    .delete()
    .eq('id', menuItemVariantId);
  
  if (error) {
    logger.error("Erreur lors de la suppression du variant du plat", { error, menuItemVariantId });
    throw error;
  }
}
