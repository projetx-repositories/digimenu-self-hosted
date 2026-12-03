import { z } from "zod";
import type { Restaurant } from "@/types/restaurant";
import {
  createDefaultPageConfig,
  isConfigurationCompatible,
  isKnownTemplateId,
} from "./templateRegistry";
import { BLOCK_KINDS, TEMPLATE_IDS, type PageConfig } from "./types";

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const themeSchema = z.object({
  theme_primary_color: hexColor,
  theme_secondary_color: hexColor,
  theme_background_color: hexColor,
  theme_text_color: hexColor,
  theme_font_heading: z.string().min(1).max(120),
  theme_font_body: z.string().min(1).max(120),
  theme_card_radius: z.enum(["none", "sm", "md", "lg", "xl", "full"]),
  theme_button_style: z.enum(["rounded", "square", "pill"]),
});

const actionSchema = z
  .object({
    id: z.string().min(1).max(64),
    type: z.enum(["phone", "whatsapp", "directions", "scroll-menu"]),
    label: z.string().min(1).max(60),
    value: z.string().max(500).optional(),
  })
  .superRefine((action, context) => {
    if (action.type === "directions" && (!action.value || !action.value.startsWith("https://"))) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "Lien d'itineraire invalide" });
    }
    if ((action.type === "phone" || action.type === "whatsapp") && !action.value) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "Action de contact incomplete" });
    }
  });

const blockSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(BLOCK_KINDS),
  zone: z.string().min(1).max(64),
  enabled: z.boolean(),
  order: z.number().int().min(0).max(20),
  settings: z.object({
    title: z.string().max(120).optional(),
    description: z.string().max(600).optional(),
    limit: z.number().int().min(1).max(6).optional(),
    actions: z.array(actionSchema).max(4).optional(),
  }),
});

const pageConfigSchema = z.object({
  schemaVersion: z.literal(1),
  templateId: z.enum(TEMPLATE_IDS),
  templateVersion: z.literal(1),
  theme: themeSchema,
  blocks: z.array(blockSchema).min(1).max(12),
});

export function parsePublishedPageConfig(input: unknown, restaurant: Restaurant): PageConfig {
  const parsed = pageConfigSchema.safeParse(input);
  if (!parsed.success || !isKnownTemplateId(parsed.data.templateId)) {
    return createDefaultPageConfig("bistro", restaurant);
  }

  const config = parsed.data as PageConfig;
  return isConfigurationCompatible(config)
    ? config
    : createDefaultPageConfig("bistro", restaurant);
}

export { pageConfigSchema };
