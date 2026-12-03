import type { ReactNode } from "react";
import type { ClientThemeId } from "@/features/client-theme/catalog";
import { EXPRESS_THEME_DEFAULTS, type ResolvedExpressTheme } from "@/features/client-theme/settings";
import { resolveClientThemeStyleTokens, toClientThemeCssVariables } from "@/features/client-theme/styleTokens";
import { useClientThemeFonts } from "@/hooks/useClientThemeFonts";
import { DEFAULT_THEME, type ThemeFormValues } from "@/types/theme";

interface ClientThemeFrameProps {
  themeId: ClientThemeId;
  expressTheme?: ResolvedExpressTheme;
  theme?: ThemeFormValues;
  children: ReactNode;
}

const ClientThemeFrame = ({ themeId, expressTheme = EXPRESS_THEME_DEFAULTS, theme, children }: ClientThemeFrameProps) => {
  const tokens = resolveClientThemeStyleTokens(themeId, theme ?? DEFAULT_THEME, expressTheme);
  const style = toClientThemeCssVariables(tokens);
  useClientThemeFonts(tokens.headingFont, tokens.bodyFont);

  if (themeId === "cafe-peach") {
    return (
      <div
        data-testid="client-theme-frame"
        data-client-theme={themeId}
        className="client-theme-frame client-theme-frame--cafe-peach"
        style={style}
      >
        <div data-testid="cafe-client-shell" className="cafe-client-shell">
          {children}
        </div>
      </div>
    );
  }

  if (themeId === "classic") {
    return (
      <div data-testid="client-theme-frame" data-client-theme={themeId} className="client-theme-frame" style={style}>
        {children}
      </div>
    );
  }

  return (
    <div
      data-testid="client-theme-frame"
      data-client-theme={themeId}
      data-density={expressTheme.layout.density}
      className="client-theme-frame client-theme-frame--express"
      style={style}
    >
      <div data-testid="express-client-shell" className="client-theme-shell">
        {children}
      </div>
    </div>
  );
};

export default ClientThemeFrame;
