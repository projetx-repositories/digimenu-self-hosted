import { useEffect } from "react";

const ignoredFontFamilies = new Set(["sans-serif", "serif", "system-ui"]);

function getPrimaryFontFamily(fontStack: string): string | null {
  const quoted = fontStack.match(/['"](.*?)['"]/);
  const family = (quoted?.[1] ?? fontStack.split(",")[0]).trim();
  return family && !ignoredFontFamilies.has(family) ? family : null;
}

export function useClientThemeFonts(headingFont: string, bodyFont: string) {
  useEffect(() => {
    const fontNames = Array.from(new Set([
      getPrimaryFontFamily(headingFont),
      getPrimaryFontFamily(bodyFont),
    ].filter((font): font is string => Boolean(font))));

    fontNames.forEach((fontName) => {
      const id = `google-font-${fontName.replace(/\s+/g, "-").toLowerCase()}`;
      if (document.getElementById(id)) return;

      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.dataset.clientThemeFont = "true";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@300;400;500;600;700&display=swap`;
      document.head.appendChild(link);
    });
  }, [bodyFont, headingFont]);
}
