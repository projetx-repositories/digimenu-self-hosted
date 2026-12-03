import type { Restaurant } from "@/types/restaurant";
import { DEFAULT_THEME, type ThemeFormValues } from "@/types/theme";
import type {
  PageBlock,
  PageBlockKind,
  PageConfig,
  TemplateDefinition,
  TemplateId,
} from "./types";

const templates: Record<TemplateId, TemplateDefinition> = {
  bistro: {
    id: "bistro",
    version: 1,
    label: "Bistrot chaleureux",
    description: "Une vitrine éditoriale avec mise en avant des spécialités.",
    zones: [
      { id: "hero", label: "Accueil", allowedBlocks: ["hero", "promotion"], maxBlocks: 1 },
      { id: "context", label: "Informations", allowedBlocks: ["restaurant-info", "actions", "hours"], maxBlocks: 3 },
      { id: "discovery", label: "À découvrir", allowedBlocks: ["categories", "featured-dishes"], maxBlocks: 2 },
      { id: "menu", label: "Carte", allowedBlocks: ["menu"], maxBlocks: 1 },
      { id: "footer", label: "Pied de page", allowedBlocks: ["social-links"], maxBlocks: 1 },
    ],
  },
  "quick-service": {
    id: "quick-service",
    version: 1,
    label: "Service rapide",
    description: "Une vitrine centrée sur la commande immédiate.",
    zones: [
      { id: "top", label: "En tête", allowedBlocks: ["hero", "promotion", "actions"], maxBlocks: 2 },
      { id: "highlights", label: "À la une", allowedBlocks: ["featured-dishes", "categories", "restaurant-info"], maxBlocks: 3 },
      { id: "menu", label: "Carte", allowedBlocks: ["menu"], maxBlocks: 1 },
      { id: "footer", label: "Pied de page", allowedBlocks: ["hours", "social-links"], maxBlocks: 2 },
    ],
  },
  minimal: {
    id: "minimal",
    version: 1,
    label: "Minimal",
    description: "Une présentation sobre qui privilégie la carte.",
    zones: [
      { id: "intro", label: "Introduction", allowedBlocks: ["hero", "restaurant-info", "actions"], maxBlocks: 3 },
      { id: "menu", label: "Carte", allowedBlocks: ["menu", "categories"], maxBlocks: 2 },
      { id: "footer", label: "Pied de page", allowedBlocks: ["hours", "social-links", "promotion"], maxBlocks: 2 },
    ],
  },
};

const resolveTheme = (restaurant: Restaurant): ThemeFormValues => ({
  theme_primary_color: restaurant.theme_primary_color ?? DEFAULT_THEME.theme_primary_color,
  theme_secondary_color: restaurant.theme_secondary_color ?? DEFAULT_THEME.theme_secondary_color,
  theme_background_color: restaurant.theme_background_color ?? DEFAULT_THEME.theme_background_color,
  theme_text_color: restaurant.theme_text_color ?? DEFAULT_THEME.theme_text_color,
  theme_font_heading: restaurant.theme_font_heading ?? DEFAULT_THEME.theme_font_heading,
  theme_font_body: restaurant.theme_font_body ?? DEFAULT_THEME.theme_font_body,
  theme_card_radius: restaurant.theme_card_radius ?? DEFAULT_THEME.theme_card_radius,
  theme_button_style: restaurant.theme_button_style ?? DEFAULT_THEME.theme_button_style,
});

const baseBlocks: Record<PageBlockKind, Omit<PageBlock, "zone" | "order">> = {
  hero: {
    id: "hero",
    kind: "hero",
    enabled: true,
    settings: { title: "Bienvenue chez nous" },
  },
  promotion: {
    id: "promotion",
    kind: "promotion",
    enabled: false,
    settings: { title: "" },
  },
  "restaurant-info": {
    id: "restaurant-info",
    kind: "restaurant-info",
    enabled: true,
    settings: {},
  },
  actions: {
    id: "actions",
    kind: "actions",
    enabled: true,
    settings: { actions: [] },
  },
  categories: {
    id: "categories",
    kind: "categories",
    enabled: true,
    settings: {},
  },
  "featured-dishes": {
    id: "featured-dishes",
    kind: "featured-dishes",
    enabled: true,
    settings: { limit: 3 },
  },
  menu: {
    id: "menu",
    kind: "menu",
    enabled: true,
    settings: {},
  },
  hours: {
    id: "hours",
    kind: "hours",
    enabled: false,
    settings: {},
  },
  "social-links": {
    id: "social-links",
    kind: "social-links",
    enabled: false,
    settings: {},
  },
};

const defaultOrderByTemplate: Record<TemplateId, Array<[PageBlockKind, string]>> = {
  bistro: [
    ["hero", "hero"],
    ["restaurant-info", "context"],
    ["actions", "context"],
    ["categories", "discovery"],
    ["featured-dishes", "discovery"],
    ["menu", "menu"],
    ["hours", "context"],
    ["social-links", "footer"],
  ],
  "quick-service": [
    ["hero", "top"],
    ["actions", "top"],
    ["promotion", "top"],
    ["featured-dishes", "highlights"],
    ["categories", "highlights"],
    ["restaurant-info", "highlights"],
    ["menu", "menu"],
    ["hours", "footer"],
    ["social-links", "footer"],
  ],
  minimal: [
    ["hero", "intro"],
    ["restaurant-info", "intro"],
    ["actions", "intro"],
    ["categories", "menu"],
    ["menu", "menu"],
    ["hours", "footer"],
    ["social-links", "footer"],
    ["promotion", "footer"],
  ],
};

export function getTemplate(templateId: TemplateId): TemplateDefinition {
  return templates[templateId];
}

export function getAllTemplates(): TemplateDefinition[] {
  return Object.values(templates);
}

export function createDefaultPageConfig(templateId: TemplateId, restaurant: Restaurant): PageConfig {
  const blocks = defaultOrderByTemplate[templateId].map(([kind, zone], order) => ({
    ...baseBlocks[kind],
    zone,
    order,
    settings: { ...baseBlocks[kind].settings },
  }));

  const actions = blocks.find((block) => block.kind === "actions");
  if (actions && restaurant.phone) {
    actions.settings.actions = [{
      id: "phone",
      type: "phone",
      label: "Appeler le restaurant",
      value: restaurant.phone,
    }];
  }

  return {
    schemaVersion: 1,
    templateId,
    templateVersion: 1,
    theme: resolveTheme(restaurant),
    blocks,
  };
}

export function canPlaceBlock(
  template: TemplateDefinition,
  block: PageBlock,
  targetZoneId: string,
): boolean {
  const zone = template.zones.find((candidate) => candidate.id === targetZoneId);
  return Boolean(zone?.allowedBlocks.includes(block.kind));
}

export function isKnownTemplateId(value: unknown): value is TemplateId {
  return typeof value === "string" && value in templates;
}

export function isConfigurationCompatible(config: PageConfig): boolean {
  const template = getTemplate(config.templateId);
  const ids = new Set<string>();
  const perZone = new Map<string, number>();
  let menuCount = 0;

  for (const block of config.blocks) {
    if (ids.has(block.id) || !canPlaceBlock(template, block, block.zone)) return false;
    ids.add(block.id);
    if (block.enabled) {
      perZone.set(block.zone, (perZone.get(block.zone) ?? 0) + 1);
    }
    if (block.kind === "menu" && block.enabled) menuCount += 1;
  }

  if (menuCount !== 1) return false;

  return template.zones.every(
    (zone) => (perZone.get(zone.id) ?? 0) <= zone.maxBlocks,
  );
}
