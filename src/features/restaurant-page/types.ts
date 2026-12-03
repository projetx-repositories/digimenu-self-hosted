import type { ThemeFormValues } from "@/types/theme";

export const TEMPLATE_IDS = ["bistro", "quick-service", "minimal"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const BLOCK_KINDS = [
  "hero",
  "promotion",
  "restaurant-info",
  "actions",
  "categories",
  "featured-dishes",
  "menu",
  "hours",
  "social-links",
] as const;
export type PageBlockKind = (typeof BLOCK_KINDS)[number];

export type PageActionType = "phone" | "whatsapp" | "directions" | "scroll-menu";

export interface PageAction {
  id: string;
  type: PageActionType;
  label: string;
  value?: string;
}

export interface PageBlock {
  id: string;
  kind: PageBlockKind;
  zone: string;
  enabled: boolean;
  order: number;
  settings: {
    title?: string;
    description?: string;
    limit?: number;
    actions?: PageAction[];
  };
}

export interface PageConfig {
  schemaVersion: 1;
  templateId: TemplateId;
  templateVersion: 1;
  theme: ThemeFormValues;
  blocks: PageBlock[];
}

export interface TemplateZoneDefinition {
  id: string;
  label: string;
  allowedBlocks: PageBlockKind[];
  maxBlocks: number;
}

export interface TemplateDefinition {
  id: TemplateId;
  version: 1;
  label: string;
  description: string;
  zones: TemplateZoneDefinition[];
}

export interface RestaurantPageDraft {
  restaurant_id: string;
  template_id: TemplateId;
  template_version: 1;
  config: PageConfig;
  revision: number;
  updated_at: string;
}

export interface RestaurantPagePublication {
  restaurant_id: string;
  template_id: TemplateId;
  template_version: 1;
  config: PageConfig;
  source_revision: number;
  published_at: string;
}
