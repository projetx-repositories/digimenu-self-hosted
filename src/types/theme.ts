import type { ClientThemeId } from "@/features/client-theme/catalog";
import type { ClientThemeSettings } from "@/features/client-theme/settings";

export interface RestaurantTheme {
  theme_primary_color: string;
  theme_secondary_color: string;
  theme_background_color: string;
  theme_text_color: string;
  theme_font_heading: string;
  theme_font_body: string;
  theme_card_radius: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
  theme_button_style: 'rounded' | 'square' | 'pill';
}

export interface ThemeFormValues {
  theme_primary_color: string;
  theme_secondary_color: string;
  theme_background_color: string;
  theme_text_color: string;
  theme_font_heading: string;
  theme_font_body: string;
  theme_card_radius: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
  theme_button_style: 'rounded' | 'square' | 'pill';
}

export type ThemeCustomizationFormValues = ThemeFormValues & {
  client_theme_id: ClientThemeId;
  client_theme_settings?: ClientThemeSettings;
};

export const FONT_OPTIONS = [
  { value: "'Poppins', sans-serif", label: 'Poppins (Défaut)' },
  { value: "'Playfair Display', serif", label: 'Playfair Display (Défaut)' },
  { value: 'system-ui', label: 'Système' },
  { value: "'Inter', sans-serif", label: 'Inter' },
  { value: "'Roboto', sans-serif", label: 'Roboto' },
  { value: "'Montserrat', sans-serif", label: 'Montserrat' },
  { value: "'Lora', serif", label: 'Lora' },
  { value: "'Open Sans', sans-serif", label: 'Open Sans' },
];

export const CARD_RADIUS_OPTIONS = [
  { value: 'none', label: 'Aucun (Carré)', class: 'rounded-none' },
  { value: 'sm', label: 'Petit', class: 'rounded-sm' },
  { value: 'md', label: 'Moyen', class: 'rounded-md' },
  { value: 'lg', label: 'Grand (Recommandé)', class: 'rounded-lg' },
  { value: 'xl', label: 'Très grand', class: 'rounded-xl' },
  { value: 'full', label: 'Arrondi complet', class: 'rounded-full' },
];

export const BUTTON_STYLE_OPTIONS = [
  { value: 'rounded', label: 'Arrondi (Recommandé)' },
  { value: 'square', label: 'Carré' },
  { value: 'pill', label: 'Pilule' },
];

export const DEFAULT_THEME: RestaurantTheme = {
  theme_primary_color: '#D4A574',
  theme_secondary_color: '#8B6F47',
  theme_background_color: '#F5F1E8',
  theme_text_color: '#2C2416',
  theme_font_heading: "'Playfair Display', serif",
  theme_font_body: "'Poppins', sans-serif",
  theme_card_radius: 'lg',
  theme_button_style: 'rounded',
};

