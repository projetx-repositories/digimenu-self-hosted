import { useMemo } from "react";
import type { Restaurant } from "@/types/restaurant";
import { DEFAULT_THEME, type ThemeFormValues } from "@/types/theme";
import { resolveClientTheme } from "@/features/client-theme/catalog";
import { resolveExpressTheme } from "@/features/client-theme/settings";

export function useRestaurantTheme(restaurant?: Restaurant | null) {
  const clientTheme = useMemo(
    () => resolveClientTheme(restaurant?.client_theme_id),
    [restaurant?.client_theme_id],
  );
  const expressTheme = useMemo(
    () => resolveExpressTheme(restaurant?.client_theme_settings),
    [restaurant?.client_theme_settings],
  );

  const theme = useMemo<ThemeFormValues>(() => ({
    theme_primary_color: restaurant?.theme_primary_color || DEFAULT_THEME.theme_primary_color,
    theme_secondary_color: restaurant?.theme_secondary_color || DEFAULT_THEME.theme_secondary_color,
    theme_background_color: restaurant?.theme_background_color || DEFAULT_THEME.theme_background_color,
    theme_text_color: restaurant?.theme_text_color || DEFAULT_THEME.theme_text_color,
    theme_font_heading: restaurant?.theme_font_heading || DEFAULT_THEME.theme_font_heading,
    theme_font_body: restaurant?.theme_font_body || DEFAULT_THEME.theme_font_body,
    theme_card_radius: restaurant?.theme_card_radius || DEFAULT_THEME.theme_card_radius,
    theme_button_style: restaurant?.theme_button_style || DEFAULT_THEME.theme_button_style,
  }), [restaurant]);

  const getCardRadiusClass = (radius: string = theme.theme_card_radius) => {
    const radiusMap: Record<string, string> = {
      none: "rounded-none",
      sm: "rounded-sm",
      md: "rounded-md",
      lg: "rounded-lg",
      xl: "rounded-xl",
      full: "rounded-3xl",
    };
    return radiusMap[radius] || "rounded-lg";
  };

  const getButtonRadiusClass = (style: string = theme.theme_button_style) => {
    const styleMap: Record<string, string> = {
      square: "rounded-none",
      pill: "rounded-full",
      rounded: "rounded-md",
    };
    return styleMap[style] || "rounded-md";
  };

  return {
    theme,
    clientTheme,
    expressTheme,
    getCardRadiusClass,
    getButtonRadiusClass,
  };
}
