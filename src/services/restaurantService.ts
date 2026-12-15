import { supabase } from "@/integrations/supabase/client";
import { requestMediaCleanup } from "@/services/mediaStorageService";
import type { Restaurant } from "@/types/restaurant";
import { logger } from "@/utils/logger";

import type { Tables } from "@/integrations/supabase/types";
import { resolveClientTheme } from "@/features/client-theme/catalog";
import { parseClientThemeSettings } from "@/features/client-theme/settings";

export function mapRestaurant(row: Tables<"restaurants">): Restaurant {
  const radius = row.theme_card_radius;
  const button = row.theme_button_style;
  return {
    ...row,
    is_published: row.is_published ?? false,
    client_theme_id: resolveClientTheme(row.client_theme_id),
    client_theme_settings: parseClientThemeSettings(row.client_theme_settings),
    opening_hours: row.opening_hours && typeof row.opening_hours === "object" && !Array.isArray(row.opening_hours)
      ? row.opening_hours : null,
    theme_card_radius: radius === "none" || radius === "sm" || radius === "md" || radius === "lg" || radius === "xl" || radius === "full" ? radius : null,
    theme_button_style: button === "rounded" || button === "square" || button === "pill" ? button : null,
  };
}

export async function getMyRestaurant(): Promise<Restaurant | null> {
  try {
    const { data, error } = await supabase.rpc('get_my_restaurant');

    if (error) throw error;
    // The RPC returns to_jsonb(r.*) for the current membership, or null.
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        typeof data.id !== "string" || typeof data.name !== "string" || typeof data.slug !== "string") return null;

    const restaurant = mapRestaurant(data as Tables<"restaurants">);
    logger.info("Restaurant retrieved for current administrator", { restaurantId: restaurant.id });
    return restaurant;
  } catch (error) {
    logger.error("Exception while resolving current restaurant", { error });
    return null;
  }
}

/**
 * Récupère un restaurant par son slug public
 */
export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  try {
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .eq('slug', slug)
      .single();

    if (error) {
      logger.warn("Restaurant non trouvé par slug", { slug, error });
      return null;
    }

    return mapRestaurant(data);
  } catch (error) {
    logger.error("Exception lors de getRestaurantBySlug", { slug, error });
    return null;
  }
}

/**
 * Récupère un restaurant par son nom de domaine personnalisé (ex: menu.chezmama.com)
 */
export async function getRestaurantByDomain(hostname: string): Promise<Restaurant | null> {
  const normalized = hostname.trim().toLowerCase().replace(/:\d+$/, "");
  if (!normalized) return null;

  try {
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .eq('custom_domain', normalized)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return mapRestaurant(data);
  } catch (error) {
    logger.error("Exception lors de getRestaurantByDomain", { hostname: normalized, error });
    return null;
  }
}

/**
 * Récupère l'établissement unique publié (utilisé en mode self-hosted autonome)
 */
export async function getSingleSelfHostedRestaurant(): Promise<Restaurant | null> {
  try {
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return mapRestaurant(data);
  } catch (error) {
    logger.error("Exception lors de getSingleSelfHostedRestaurant", { error });
    return null;
  }
}

/**
 * Récupère un restaurant par son ID
 */
export async function getRestaurantById(id: string): Promise<Restaurant | null> {
  try {
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      logger.error("Erreur lors de la récupération du restaurant par ID", { id, error });
      return null;
    }

    return mapRestaurant(data);
  } catch (error) {
    logger.error("Exception lors de getRestaurantById", { id, error });
    return null;
  }
}

/**
 * Met à jour les informations du restaurant (y compris le thème)
 */
export async function updateRestaurant(
  restaurantId: string,
  data: Partial<Restaurant>
): Promise<Restaurant> {
  try {
    const previousLogo = data.logo_url !== undefined
      ? await supabase.from('restaurants').select('logo_url').eq('id', restaurantId).maybeSingle()
      : null;
    if (previousLogo?.error) throw previousLogo.error;

    // Si le slug est modifié, vérifier qu'il est unique
    if (data.slug) {
      const { data: existing, error: checkError } = await supabase
        .from('restaurants')
        .select('id')
        .eq('slug', data.slug)
        .neq('id', restaurantId)
        .maybeSingle();

      if (checkError) {
        logger.error("Erreur lors de la vérification du slug", { error: checkError });
        throw checkError;
      }

      if (existing) {
        throw new Error("Ce slug est déjà utilisé par un autre restaurant. Veuillez en choisir un autre.");
      }
    }

    if (data.custom_domain) {
      const normalizedDomain = data.custom_domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      data = { ...data, custom_domain: normalizedDomain || null };
      if (normalizedDomain) {
        const { data: existingDomain, error: domainCheckError } = await supabase
          .from('restaurants')
          .select('id')
          .eq('custom_domain', normalizedDomain)
          .neq('id', restaurantId)
          .maybeSingle();

        if (domainCheckError) {
          throw domainCheckError;
        }
        if (existingDomain) {
          throw new Error("Ce nom de domaine personnalisé est déjà associé à un autre établissement.");
        }
      }
    }

    const { data: restaurant, error } = await supabase
      .from('restaurants')
      .update(data)
      .eq('id', restaurantId)
      .select()
      .single();

    if (error) {
      logger.error("Erreur lors de la mise à jour du restaurant", { error, restaurantId });
      throw error;
    }

    if (previousLogo?.data?.logo_url && previousLogo.data.logo_url !== restaurant.logo_url) {
      void requestMediaCleanup(restaurantId, previousLogo.data.logo_url);
    }

    logger.info("Restaurant mis à jour avec succès", { restaurantId, updatedFields: Object.keys(data) });
    return mapRestaurant(restaurant);
  } catch (error) {
    logger.error("Exception lors de updateRestaurant", { error });
    throw error;
  }
}

/**
 * Active/désactive la publication du restaurant (rend le menu public)
 */
export async function togglePublish(restaurantId: string, isPublished: boolean): Promise<Restaurant> {
  return updateRestaurant(restaurantId, { is_published: isPublished });
}

