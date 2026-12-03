type Rgb = { red: number; green: number; blue: number };

const LIGHT_INK = "#F8FAFC";
const DARK_INK = "#15181D";

function hexToRgb(color: string): Rgb | null {
  const normalized = color.trim().replace("#", "");
  const expanded = normalized.length === 3
    ? normalized.split("").map((channel) => `${channel}${channel}`).join("")
    : normalized;

  if (!/^[\dA-Fa-f]{6}$/.test(expanded)) return null;

  return {
    red: Number.parseInt(expanded.slice(0, 2), 16),
    green: Number.parseInt(expanded.slice(2, 4), 16),
    blue: Number.parseInt(expanded.slice(4, 6), 16),
  };
}

function relativeLuminance(color: string) {
  const rgb = hexToRgb(color);
  if (!rgb) return 0;

  const [red, green, blue] = [rgb.red, rgb.green, rgb.blue].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function getContrastRatio(foreground: string, background: string) {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)]
    .sort((first, second) => second - first);

  return (lighter + 0.05) / (darker + 0.05);
}

function mixColors(from: string, to: string, weight: number) {
  const fromRgb = hexToRgb(from);
  const toRgb = hexToRgb(to);
  if (!fromRgb || !toRgb) return from;

  const mixChannel = (start: number, end: number) => Math.round(start + (end - start) * weight)
    .toString(16)
    .padStart(2, "0");

  return `#${mixChannel(fromRgb.red, toRgb.red)}${mixChannel(fromRgb.green, toRgb.green)}${mixChannel(fromRgb.blue, toRgb.blue)}`.toUpperCase();
}

/**
 * Preserves the configured hue whenever possible. If it is too close to the
 * target surface, it is progressively mixed toward a readable ink color.
 */
export function ensureReadableColor(foreground: string, background: string, minimumContrast = 4.5) {
  if (getContrastRatio(foreground, background) >= minimumContrast) return foreground;

  const target = relativeLuminance(background) < 0.45 ? LIGHT_INK : DARK_INK;
  for (let weight = 0.05; weight <= 1; weight += 0.05) {
    const candidate = mixColors(foreground, target, weight);
    if (getContrastRatio(candidate, background) >= minimumContrast) return candidate;
  }

  return target;
}

export function getReadableTextColor(background: string) {
  return getContrastRatio(LIGHT_INK, background) >= getContrastRatio(DARK_INK, background)
    ? LIGHT_INK
    : DARK_INK;
}
