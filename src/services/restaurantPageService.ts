import { supabase } from "@/integrations/supabase/client";
import type { Restaurant } from "@/types/restaurant";
import { createDefaultPageConfig } from "@/features/restaurant-page/templateRegistry";
import { parsePublishedPageConfig } from "@/features/restaurant-page/schema";
import type { PageConfig, TemplateId } from "@/features/restaurant-page/types";

interface StoredPageConfig {
  restaurant_id: string;
  template_id: TemplateId;
  template_version: number;
  config: unknown;
  revision?: number;
  source_revision?: number;
  updated_at?: string;
  published_at?: string;
}

interface PageConfigClient {
  from: (table: "restaurant_page_drafts" | "restaurant_page_publications") => {
    select: (columns: string) => {
      eq: (column: "restaurant_id", value: string) => {
        maybeSingle: () => Promise<{ data: StoredPageConfig | null; error: Error | null }>;
      };
    };
  };
  rpc: (name: string, params: Record<string, unknown>) => {
    single: () => Promise<{ data: StoredPageConfig | null; error: Error | null }>;
  };
}

const pageConfigClient = supabase as unknown as PageConfigClient;

export interface RestaurantPageDraftState {
  config: PageConfig;
  revision: number;
  updatedAt?: string;
}

export interface RestaurantPagePublicationState {
  config: PageConfig;
  sourceRevision: number;
  publishedAt?: string;
}

export async function getRestaurantPageDraft(
  restaurant: Restaurant,
): Promise<RestaurantPageDraftState> {
  const { data, error } = await pageConfigClient
    .from("restaurant_page_drafts")
    .select("restaurant_id, template_id, template_version, config, revision, updated_at")
    .eq("restaurant_id", restaurant.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return { config: createDefaultPageConfig("bistro", restaurant), revision: 0 };

  return {
    config: parsePublishedPageConfig(data.config, restaurant),
    revision: data.revision ?? 0,
    updatedAt: data.updated_at,
  };
}

export async function getPublishedRestaurantPageConfig(
  restaurant: Restaurant,
): Promise<RestaurantPagePublicationState> {
  const { data, error } = await pageConfigClient
    .from("restaurant_page_publications")
    .select("restaurant_id, template_id, template_version, config, source_revision, published_at")
    .eq("restaurant_id", restaurant.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    return { config: createDefaultPageConfig("bistro", restaurant), sourceRevision: 0 };
  }

  return {
    config: parsePublishedPageConfig(data.config, restaurant),
    sourceRevision: data.source_revision ?? 0,
    publishedAt: data.published_at,
  };
}

export async function saveRestaurantPageDraft({
  restaurantId,
  config,
  expectedRevision,
}: {
  restaurantId: string;
  config: PageConfig;
  expectedRevision: number;
}): Promise<RestaurantPageDraftState> {
  const { data, error } = await pageConfigClient
    .rpc("save_restaurant_page_draft", {
      p_restaurant_id: restaurantId,
      p_template_id: config.templateId,
      p_template_version: config.templateVersion,
      p_config: config,
      p_expected_revision: expectedRevision,
    })
    .single();

  if (error || !data) throw error ?? new Error("Brouillon de vitrine introuvable");

  return {
    config,
    revision: data.revision ?? expectedRevision + 1,
    updatedAt: data.updated_at,
  };
}

export async function publishRestaurantPageConfig({
  restaurantId,
  expectedRevision,
}: {
  restaurantId: string;
  expectedRevision: number;
}): Promise<RestaurantPagePublicationState> {
  const { data, error } = await pageConfigClient
    .rpc("publish_restaurant_page_config", {
      p_restaurant_id: restaurantId,
      p_expected_revision: expectedRevision,
    })
    .single();

  if (error || !data) throw error ?? new Error("Publication de vitrine introuvable");

  return {
    config: data.config as PageConfig,
    sourceRevision: data.source_revision ?? expectedRevision,
    publishedAt: data.published_at,
  };
}
