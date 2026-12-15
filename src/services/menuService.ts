import { supabase } from "@/integrations/supabase/client";
import { requestMediaCleanup } from './mediaStorageService';
import { MenuItem } from "@/components/menu/MenuItemCard";
import { Category } from "@/components/menu/CategoryTabs";
import { intelligentCache } from "@/utils/cache";
import { logger } from "@/utils/logger";
import { mapRestaurant } from "@/services/restaurantService";
import type { TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import type { Restaurant } from "@/types/restaurant";

/**
 * Résout le restaurant_id :
 * - Si un ID valide est passé en chaîne, on l'utilise.
 * - Sinon, on cherche via restaurant_members pour l'utilisateur connecté.
 * - En fallback, on prend le premier restaurant existant.
 */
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

  // Fallback: premier restaurant existant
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

// Older installations used image, active and order before the tenant migrations.
function menuItemImage(row: { image_url?: string | null; image?: string | null }): string {
  return row.image_url || row.image || "";
}

function categoryOrder(row: { display_order?: number | null; order?: number | null }): number {
  return row.display_order ?? row.order ?? 0;
}

function menuItemAvailable(item: { is_available?: boolean | null; active?: boolean | null }): boolean {
  return item.is_available ?? item.active ?? true;
}

// Cache optimized methods with longer TTL for static data
export async function getCategories(restaurantId?: unknown): Promise<Category[]> {
  const targetId = typeof restaurantId === 'string' && restaurantId.trim().length > 0
    ? restaurantId.trim()
    : await resolveRestaurantId(restaurantId);

  const cacheKey = targetId ? `categories_${targetId}` : 'categories';
  const cached = intelligentCache.get(cacheKey) as Category[] | null;
  if (cached) return cached;

  let query = supabase
    .from('categories')
    .select('*');

  if (targetId) {
    query = query.eq('restaurant_id', targetId);
  }

  const { data, error } = await query;
  
  if (error) {
    logger.error("Erreur lors de la récupération des catégories", { error });
    throw error;
  }
  
  const categories: Category[] = (data || []).map(item => ({
    id: item.id,
    name: item.name,
    order: categoryOrder(item)
  })).sort((a, b) => a.order - b.order);

  // Cache for 10 minutes
  intelligentCache.set(cacheKey, categories, 600000);
  
  return categories;
}

export async function getMenuItemById(id: string): Promise<MenuItem | null> {
  const { data, error } = await supabase
    .from('menu_items')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    logger.error("Erreur lors de la récupération du plat", { error, menuItemId: id });
    throw error;
  }

  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    description: data.description || "",
    price: data.price,
    image: menuItemImage(data),
    categoryId: data.category_id,
    restaurant_id: data.restaurant_id,
    is_signature: data.is_signature
  };
}

export async function getMenuItems(restaurantId?: unknown, { includeUnavailable = false } = {}): Promise<MenuItem[]> {
  const targetId = typeof restaurantId === 'string' && restaurantId.trim().length > 0
    ? restaurantId.trim()
    : await resolveRestaurantId(restaurantId);

  let query = supabase
    .from('menu_items')
    .select('*');

  if (targetId) {
    query = query.eq('restaurant_id', targetId);
  }

  const { data, error } = await query;
  
  if (error) {
    logger.error("Erreur lors de la récupération des plats", { error });
    throw error;
  }
  
  return (data || [])
    .filter(item => includeUnavailable || (menuItemAvailable(item)))
    .map(item => ({
      id: item.id,
      name: item.name,
      description: item.description || "",
      price: item.price,
      image: menuItemImage(item),
      categoryId: item.category_id,
      is_available: menuItemAvailable(item),
      restaurant_id: item.restaurant_id,
      is_signature: item.is_signature
    }));
}

export async function getAdminMenu(restaurantId: string) {
  const [menuItems, categories] = await Promise.all([
    getMenuItems(restaurantId, { includeUnavailable: true }),
    getCategories(restaurantId),
  ]);
  return { menuItems, categories };
}

// Optimized method with better caching
export async function getMenuItemsWithVariants(restaurantId?: unknown): Promise<MenuItem[]> {
  const targetId = typeof restaurantId === 'string' && restaurantId.trim().length > 0
    ? restaurantId.trim()
    : await resolveRestaurantId(restaurantId);

  const cacheKey = targetId ? `menu_items_with_variants_${targetId}` : 'menu_items_with_variants';
  const cached = intelligentCache.get(cacheKey) as MenuItem[] | null;
  if (cached) return cached;

  let query = supabase
    .from('menu_items')
    .select(`
      *,
      menu_item_variants:menu_item_variants(
        id,
        variant_id,
        is_required,
        variant:variants(*)
      )
    `)
    .order('name');

  if (targetId) {
    query = query.eq('restaurant_id', targetId);
  }

  const { data, error } = await query;
  
  if (error) {
    logger.error("Erreur lors de la récupération des plats avec variants", { error });
    throw error;
  }
  
  const menuItems: MenuItem[] = (data || [])
    .filter(item => (menuItemAvailable(item)))
    .map(item => ({
      id: item.id,
      name: item.name,
      description: item.description || "",
      price: item.price,
      image: menuItemImage(item),
      categoryId: item.category_id,
      hasVariants: item.menu_item_variants && item.menu_item_variants.length > 0,
      restaurant_id: item.restaurant_id,
      is_signature: item.is_signature
    }));

  intelligentCache.set(cacheKey, menuItems, 120000);

  return menuItems;
}

// Combined query for better performance - fetch categories and menu items together
export async function getCategoriesAndMenuItems(restaurantId?: unknown): Promise<{
  categories: Category[];
  menuItems: MenuItem[];
}> {
  const [categoriesResult, menuItemsResult] = await Promise.all([
    getCategories(restaurantId),
    getMenuItemsWithVariants(restaurantId)
  ]);

  return {
    categories: categoriesResult,
    menuItems: menuItemsResult
  };
}

// Optimized signature dishes with intelligent caching
export async function getOptimizedSignatureDishes(restaurantId?: unknown): Promise<MenuItem[]> {
  const targetId = typeof restaurantId === 'string' && restaurantId.trim().length > 0
    ? restaurantId.trim()
    : await resolveRestaurantId(restaurantId);

  const cacheKey = targetId ? `signature_dishes_${targetId}` : 'signature_dishes';
  const cached = intelligentCache.get(cacheKey) as MenuItem[] | null;
  if (cached) return cached;

  let query = supabase
    .from('menu_items')
    .select('*')
    .eq('is_signature', true)
    .order('name');

  if (targetId) {
    query = query.eq('restaurant_id', targetId);
  }

  const { data, error } = await query;
  
  if (error) {
    logger.error("Erreur lors de la récupération des plats signatures", { error });
    throw error;
  }
  
  const signatureDishes: MenuItem[] = (data || [])
    .filter(item => (menuItemAvailable(item)))
    .map(item => ({
      id: item.id,
      name: item.name,
      description: item.description || "",
      price: item.price,
      image: menuItemImage(item),
      categoryId: item.category_id,
      restaurant_id: item.restaurant_id,
      is_signature: true
    }));

  intelligentCache.set(cacheKey, signatureDishes, 120000);

  return signatureDishes;
}

export async function createMenuItem(item: Omit<MenuItem, "id">, restaurantId?: unknown): Promise<MenuItem> {
  const targetId = typeof restaurantId === 'string' && restaurantId.trim().length > 0
    ? restaurantId.trim()
    : (item.restaurant_id || await resolveRestaurantId(restaurantId));

  if (!targetId) throw new Error("Restaurant introuvable.");
  const payload: TablesInsert<"menu_items"> = {
    restaurant_id: targetId,
    name: item.name,
    description: item.description,
    price: item.price,
    image_url: item.image,
    category_id: item.categoryId,
    is_available: true,
    is_signature: item.is_signature ?? false,
  };

  const { data, error } = await supabase
    .from('menu_items')
    .insert(payload)
    .select()
    .single();
  
  if (error) {
    logger.error("Erreur lors de la création du plat", { error });
    throw error;
  }

  intelligentCache.delete('menu_items_with_variants');
  intelligentCache.delete('signature_dishes');
  if (targetId) {
    intelligentCache.delete(`menu_items_with_variants_${targetId}`);
    intelligentCache.delete(`signature_dishes_${targetId}`);
  }
  
  return {
    id: data.id,
    name: data.name,
    description: data.description || "",
    price: data.price,
    image: menuItemImage(data),
    categoryId: data.category_id,
    restaurant_id: data.restaurant_id,
    is_signature: data.is_signature
  };
}

export async function updateMenuItem(item: MenuItem): Promise<MenuItem> {
  const targetId = item.restaurant_id || await resolveRestaurantId();

  const { data: previous, error: previousError } = await supabase
    .from('menu_items')
    .select('image_url')
    .eq('id', item.id)
    .maybeSingle();
  if (previousError) throw previousError;

  const payload: TablesUpdate<"menu_items"> = {
    name: item.name,
    description: item.description,
    price: item.price,
    image_url: item.image,
    category_id: item.categoryId,
    is_signature: item.is_signature ?? false,
  };

  if (targetId) payload.restaurant_id = targetId;

  const { data, error } = await supabase
    .from('menu_items')
    .update(payload)
    .eq('id', item.id)
    .select()
    .single();
  
  if (error) {
    logger.error("Erreur lors de la mise à jour du plat", { error, menuItemId: item.id });
    throw error;
  }

  if (previous?.image_url && previous.image_url !== data.image_url) {
    void requestMediaCleanup(targetId, previous.image_url);
  } else {
    void requestMediaCleanup(targetId);
  }

  intelligentCache.delete('menu_items_with_variants');
  intelligentCache.delete('signature_dishes');
  if (targetId) {
    intelligentCache.delete(`menu_items_with_variants_${targetId}`);
    intelligentCache.delete(`signature_dishes_${targetId}`);
  }
  
  return {
    id: data.id,
    name: data.name,
    description: data.description || "",
    price: data.price,
    image: menuItemImage(data),
    categoryId: data.category_id,
    restaurant_id: data.restaurant_id,
    is_signature: data.is_signature
  };
}

export async function toggleSignatureDish(
  itemId: string,
  isSignature: boolean,
  restaurantId: string,
): Promise<void> {
  return updateMenuFlag(itemId, restaurantId, { is_signature: isSignature });
}

export function setMenuAvailability(itemId: string, restaurantId: string, available: boolean) {
  return updateMenuFlag(itemId, restaurantId, { is_available: available });
}

async function updateMenuFlag(itemId: string, restaurantId: string, change: { is_signature: boolean } | { is_available: boolean }) {
  const { data, error } = await supabase
    .from('menu_items')
    .update(change)
    .eq('id', itemId)
    .eq('restaurant_id', restaurantId)
    .select('id')
    .maybeSingle();
  
  if (error) {
    logger.error("Erreur lors de la modification du plat", { error, menuItemId: itemId, change });
    throw error;
  }

  if (!data) {
    throw new Error("Plat introuvable ou non autorisé");
  }

  intelligentCache.delete('menu_items_with_variants');
  intelligentCache.delete('signature_dishes');
  intelligentCache.delete(`menu_items_with_variants_${restaurantId}`);
  intelligentCache.delete(`signature_dishes_${restaurantId}`);
}

export async function deleteMenuItem(id: string): Promise<{success: boolean, deactivated: boolean, message: string}> {
  const { data: currentItem, error: currentItemError } = await supabase
    .from('menu_items')
    .select('image_url, restaurant_id')
    .eq('id', id)
    .maybeSingle();
  if (currentItemError) throw currentItemError;

  try {
    const { data: orderItems } = await supabase
      .from('order_items')
      .select('id')
      .eq('menu_item_id', id)
      .limit(1);
    
    if (orderItems && orderItems.length > 0) {
      const { error } = await supabase
        .from('menu_items')
        .update({ is_available: false })
        .eq('id', id);
      
      if (error) throw error;

      intelligentCache.delete('menu_items_with_variants');
      intelligentCache.delete('signature_dishes');
      
      return {
        success: true,
        deactivated: true,
        message: "Le plat a été désactivé car il est référencé dans des commandes."
      };
    }
  } catch {
    // Si la table order_items n'existe pas encore
  }
  
  const { error } = await supabase
    .from('menu_items')
    .delete()
    .eq('id', id);
  
  if (error) {
    logger.error("Erreur lors de la suppression du plat", { error, menuItemId: id });
    throw error;
  }

  void requestMediaCleanup(currentItem?.restaurant_id, currentItem?.image_url);

  intelligentCache.delete('menu_items_with_variants');
  intelligentCache.delete('signature_dishes');
  
  return {
    success: true,
    deactivated: false,
    message: "Le plat a été supprimé avec succès."
  };
}

export async function createCategory(category: Omit<Category, "id">, restaurantId?: unknown): Promise<Category> {
  const targetId = typeof restaurantId === 'string' && restaurantId.trim().length > 0
    ? restaurantId.trim()
    : await resolveRestaurantId(restaurantId);

  if (!targetId) throw new Error("Restaurant introuvable.");
  const payload: TablesInsert<"categories"> = {
    restaurant_id: targetId,
    name: category.name,
    display_order: category.order,
    is_active: true
  };

  const { data, error } = await supabase
    .from('categories')
    .insert(payload)
    .select()
    .single();
  
  if (error) {
    logger.error("Erreur lors de la création de la catégorie", { error });
    throw error;
  }

  intelligentCache.delete('categories');
  
  return {
    id: data.id,
    name: data.name,
    order: categoryOrder(data)
  };
}

export async function updateCategory(category: Category): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .update({
      name: category.name,
      display_order: category.order
    })
    .eq('id', category.id)
    .select()
    .single();
  
  if (error) {
    logger.error("Erreur lors de la mise à jour de la catégorie", { error, categoryId: category.id });
    throw error;
  }

  intelligentCache.delete('categories');
  
  return {
    id: data.id,
    name: data.name,
    order: categoryOrder(data)
  };
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id);
  
  if (error) {
    logger.error("Erreur lors de la suppression de la catégorie", { error, categoryId: id });
    throw error;
  }

  intelligentCache.delete('categories');
}

export async function getPublicMenu(slug: string): Promise<{
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
}> {
  const { data: restaurant, error: restError } = await supabase
    .from('restaurants')
    .select('*')
    .eq('slug', slug)
    .single();

  if (restError || !restaurant) {
    throw new Error("Restaurant introuvable");
  }

  const [categories, items] = await Promise.all([
    getCategories(restaurant.id),
    getMenuItemsWithVariants(restaurant.id)
  ]);

  return {
    restaurant: mapRestaurant(restaurant),
    categories,
    items
  };
}
