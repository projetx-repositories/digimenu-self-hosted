import { DEFAULT_THEME, type ThemeFormValues } from "@/types/theme";
import { EXPRESS_THEME_DEFAULTS } from "@/features/client-theme/settings";

export const CLIENT_THEME_IDS = ["classic", "express-red", "cafe-peach"] as const;

export type ClientThemeId = (typeof CLIENT_THEME_IDS)[number];

export interface ClientThemeLayoutTokens {
  canvas: string;
  surface: string;
  softSurface: string;
  ink: string;
  accent: string;
  border: string;
}

export interface ClientThemeDefinition {
  id: ClientThemeId;
  label: string;
  description: string;
  tokens: ThemeFormValues;
  layout: ClientThemeLayoutTokens;
}

export const EXPRESS_RED_TOKENS: ThemeFormValues = {
  theme_primary_color: "#E90724",
  theme_secondary_color: "#16171B",
  theme_background_color: "#E8E9F0",
  theme_text_color: "#16171B",
  theme_font_heading: "'Inter', sans-serif",
  theme_font_body: "'Inter', sans-serif",
  theme_card_radius: "xl",
  theme_button_style: "pill",
};

export const CAFE_PEACH_TOKENS: ThemeFormValues = {
  theme_primary_color: "#FF9865",
  theme_secondary_color: "#262421",
  theme_background_color: "#F7C3A5",
  theme_text_color: "#262421",
  theme_font_heading: "'Poppins', sans-serif",
  theme_font_body: "'Poppins', sans-serif",
  theme_card_radius: "xl",
  theme_button_style: "pill",
};

export const clientThemeCatalog: Record<ClientThemeId, ClientThemeDefinition> = {
  classic: {
    id: "classic",
    label: "Classic",
    description: "La présentation actuelle de votre restaurant.",
    tokens: DEFAULT_THEME,
    layout: {
      canvas: DEFAULT_THEME.theme_background_color,
      surface: "#FFFFFF",
      softSurface: "#F8F6F1",
      ink: DEFAULT_THEME.theme_text_color,
      accent: DEFAULT_THEME.theme_primary_color,
      border: "#E7E2D8",
    },
  },
  "express-red": {
    id: "express-red",
    label: "Commande express",
    description: "Une commande claire avec un panier latéral sur ordinateur.",
    tokens: EXPRESS_RED_TOKENS,
    layout: {
      ...EXPRESS_THEME_DEFAULTS.colors,
    },
  },
  "cafe-peach": {
    id: "cafe-peach",
    label: "Comptoir pêche",
    description: "Une commande avec navigation latérale, recherche et panier fixe.",
    tokens: CAFE_PEACH_TOKENS,
    layout: {
      canvas: "#F7C3A5",
      surface: "#FFFFFF",
      softSurface: "#F2F1EF",
      ink: "#262421",
      accent: "#FF9865",
      border: "#EAE7E2",
    },
  },
};

export function resolveClientTheme(value: unknown): ClientThemeId {
  return CLIENT_THEME_IDS.includes(value as ClientThemeId) ? (value as ClientThemeId) : "classic";
}
