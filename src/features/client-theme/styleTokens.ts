import type { CSSProperties } from "react";
import { clientThemeCatalog, type ClientThemeId } from "@/features/client-theme/catalog";
import type { ResolvedExpressTheme } from "@/features/client-theme/settings";
import type { ThemeFormValues } from "@/types/theme";
import { ensureReadableColor, getReadableTextColor } from "@/features/client-theme/colorContrast";

export interface ClientThemeStyleTokens {
  pageBg: string;
  surface: string;
  softSurface: string;
  heading: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  onHeading: string;
  controlSurface: string;
  controlHoverSurface: string;
  controlText: string;
  controlBorder: string;
  border: string;
  cardRadius: string;
  buttonRadius: string;
  shellRadius: string;
  headingFont: string;
  bodyFont: string;
}

const cardRadiusValues: Record<ThemeFormValues["theme_card_radius"], string> = {
  none: "0px",
  sm: "0.125rem",
  md: "0.375rem",
  lg: "0.5rem",
  xl: "0.75rem",
  full: "1.5rem",
};

const buttonRadiusValues: Record<ThemeFormValues["theme_button_style"], string> = {
  square: "0px",
  rounded: "0.375rem",
  pill: "9999px",
};

const expressRadiusValues = {
  lg: "1rem",
  xl: "1.5rem",
  "2xl": "1.75rem",
} as const;

export function resolveClientThemeStyleTokens(
  themeId: ClientThemeId,
  theme: ThemeFormValues,
  expressTheme: ResolvedExpressTheme,
): ClientThemeStyleTokens {
  const dark = expressTheme.appearance.mode === "dark";
  const pageBg = dark ? "#131314" : theme.theme_background_color;
  const surface = dark ? "#1E1F20" : "#FFFFFF";
  const softSurface = dark ? "#292A2D" : "#F8F8F8";
  const border = dark ? "#3C4043" : "#E5E7EB";
  const heading = ensureReadableColor(theme.theme_secondary_color, surface);
  const text = ensureReadableColor(dark ? "#E3E3E3" : theme.theme_text_color, surface);
  const accent = ensureReadableColor(theme.theme_primary_color, surface);
  const controlSurface = dark ? "#303238" : "#FFFFFF";
  const controlText = ensureReadableColor(text, controlSurface);
  const controlBorder = dark ? "#4A4D54" : border;

  if (themeId === "cafe-peach") {
    const layout = clientThemeCatalog["cafe-peach"].layout;
    const cafePageBg = dark ? "#171412" : layout.canvas;
    const cafeSurface = dark ? "#211D1A" : layout.surface;
    const cafeSoftSurface = dark ? "#2C2723" : layout.softSurface;
    const cafeBorder = dark ? "#453D37" : layout.border;
    const cafeHeading = ensureReadableColor(theme.theme_secondary_color, cafeSurface);
    const cafeText = ensureReadableColor(dark ? "#E9E2DC" : theme.theme_text_color, cafeSurface);
    const cafeAccent = ensureReadableColor(theme.theme_primary_color, cafeSurface);
    const cafeControlSurface = dark ? "#332D29" : "#FFFFFF";

    return {
      pageBg: cafePageBg,
      surface: cafeSurface,
      softSurface: cafeSoftSurface,
      heading: cafeHeading,
      text: cafeText,
      muted: dark ? "#BFB4AB" : "#6F6964",
      accent: cafeAccent,
      onAccent: getReadableTextColor(cafeAccent),
      onHeading: getReadableTextColor(cafeHeading),
      controlSurface: cafeControlSurface,
      controlHoverSurface: dark ? "#403832" : cafeSoftSurface,
      controlText: ensureReadableColor(cafeText, cafeControlSurface),
      controlBorder: dark ? "#554B44" : cafeBorder,
      border: cafeBorder,
      cardRadius: "1rem",
      buttonRadius: "9999px",
      shellRadius: "1.75rem",
      headingFont: "'Poppins', sans-serif",
      bodyFont: "'Poppins', sans-serif",
    };
  }

  if (themeId === "express-red") {
    const preset = clientThemeCatalog["express-red"].tokens;
    return {
      pageBg: dark ? pageBg : expressTheme.colors.canvas,
      surface: dark ? surface : expressTheme.colors.surface,
      softSurface: dark ? softSurface : expressTheme.colors.softSurface,
      heading: ensureReadableColor(theme.theme_secondary_color, dark ? surface : expressTheme.colors.surface),
      text: ensureReadableColor(dark ? text : expressTheme.colors.ink, dark ? surface : expressTheme.colors.surface),
      muted: dark ? "#B7BEC9" : "#667085",
      accent: ensureReadableColor(theme.theme_primary_color, dark ? surface : expressTheme.colors.surface),
      onAccent: getReadableTextColor(ensureReadableColor(theme.theme_primary_color, dark ? surface : expressTheme.colors.surface)),
      onHeading: getReadableTextColor(ensureReadableColor(theme.theme_secondary_color, dark ? surface : expressTheme.colors.surface)),
      controlSurface: dark ? controlSurface : expressTheme.colors.surface,
      controlHoverSurface: dark ? "#3A3D43" : expressTheme.colors.softSurface,
      controlText: ensureReadableColor(dark ? controlText : expressTheme.colors.ink, dark ? controlSurface : expressTheme.colors.surface),
      controlBorder: dark ? controlBorder : expressTheme.colors.border,
      border: dark ? border : expressTheme.colors.border,
      cardRadius: expressRadiusValues[expressTheme.shape.panelRadius],
      buttonRadius: expressTheme.shape.controlRadius === "pill" ? "9999px" : "0.75rem",
      shellRadius: expressRadiusValues[expressTheme.shape.shellRadius],
      headingFont: preset.theme_font_heading,
      bodyFont: preset.theme_font_body,
    };
  }

  const layout = clientThemeCatalog.classic.layout;
  return {
    pageBg,
    surface: dark ? surface : layout.surface,
    softSurface: dark ? softSurface : layout.softSurface,
    heading: ensureReadableColor(theme.theme_secondary_color, dark ? surface : layout.surface),
    text: ensureReadableColor(dark ? text : theme.theme_text_color, dark ? surface : layout.surface),
    muted: dark ? "#B7BEC9" : "#6B7280",
    accent: ensureReadableColor(theme.theme_primary_color, dark ? surface : layout.surface),
    onAccent: getReadableTextColor(ensureReadableColor(theme.theme_primary_color, dark ? surface : layout.surface)),
    onHeading: getReadableTextColor(ensureReadableColor(theme.theme_secondary_color, dark ? surface : layout.surface)),
    controlSurface,
    controlHoverSurface: dark ? "#3A3D43" : layout.softSurface,
    controlText,
    controlBorder,
    border: dark ? border : layout.border,
    cardRadius: cardRadiusValues[theme.theme_card_radius],
    buttonRadius: buttonRadiusValues[theme.theme_button_style],
    shellRadius: "1rem",
    headingFont: theme.theme_font_heading,
    bodyFont: theme.theme_font_body,
  };
}

export function toClientThemeCssVariables(tokens: ClientThemeStyleTokens): CSSProperties {
  return {
    "--client-page-bg": tokens.pageBg,
    "--client-surface": tokens.surface,
    "--client-soft-surface": tokens.softSurface,
    "--client-heading": tokens.heading,
    "--client-text": tokens.text,
    "--client-muted": tokens.muted,
    "--client-accent": tokens.accent,
    "--client-on-accent": tokens.onAccent,
    "--client-on-heading": tokens.onHeading,
    "--client-control-surface": tokens.controlSurface,
    "--client-control-hover-surface": tokens.controlHoverSurface,
    "--client-control-text": tokens.controlText,
    "--client-control-border": tokens.controlBorder,
    "--client-border": tokens.border,
    "--client-card-radius": tokens.cardRadius,
    "--client-button-radius": tokens.buttonRadius,
    "--client-heading-font": tokens.headingFont,
    "--client-body-font": tokens.bodyFont,
    "--client-theme-canvas": tokens.pageBg,
    "--client-theme-surface": tokens.surface,
    "--client-theme-soft-surface": tokens.softSurface,
    "--client-theme-ink": tokens.heading,
    "--client-theme-accent": tokens.accent,
    "--client-theme-on-ink": tokens.onHeading,
    "--client-theme-on-accent": tokens.onAccent,
    "--client-theme-border": tokens.border,
    "--client-theme-shell-radius": tokens.shellRadius,
    "--client-theme-panel-radius": tokens.cardRadius,
    "--client-theme-control-radius": tokens.buttonRadius,
    "--theme-primary": tokens.accent,
    "--theme-secondary": tokens.heading,
    "--theme-on-primary": tokens.onAccent,
    "--theme-background": tokens.pageBg,
    "--theme-text": tokens.text,
    "--font-heading": tokens.headingFont,
    "--font-body": tokens.bodyFont,
  } as CSSProperties;
}
