import { z } from "zod";

const optionalHexColor = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .optional()
  .catch(undefined);

const expressColorsSchema = z.object({
  canvas: optionalHexColor,
  surface: optionalHexColor,
  softSurface: optionalHexColor,
  ink: optionalHexColor,
  accent: optionalHexColor,
  border: optionalHexColor,
});

const expressLayoutSchema = z.object({
  density: z.enum(["comfortable", "compact"]).optional().catch(undefined),
  showRecommendations: z.boolean().optional().catch(undefined),
  recommendationsLimit: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional().catch(undefined),
});

const expressShapeSchema = z.object({
  shellRadius: z.enum(["xl", "2xl"]).optional().catch(undefined),
  panelRadius: z.enum(["lg", "xl", "2xl"]).optional().catch(undefined),
  controlRadius: z.enum(["pill", "rounded"]).optional().catch(undefined),
});

const appearanceSchema = z.object({
  mode: z.enum(["light", "dark"]).optional().catch(undefined),
});

const clientThemeSettingsSchema = z.object({
  version: z.literal(1),
  express: z
    .object({
      colors: expressColorsSchema.optional().catch(undefined),
      layout: expressLayoutSchema.optional().catch(undefined),
      shape: expressShapeSchema.optional().catch(undefined),
    })
    .optional()
    .catch(undefined),
  appearance: appearanceSchema.optional().catch(undefined),
});

export type ExpressThemeColors = {
  canvas: string;
  surface: string;
  softSurface: string;
  ink: string;
  accent: string;
  border: string;
};

export type ExpressThemeLayout = {
  density: "comfortable" | "compact";
  showRecommendations: boolean;
  recommendationsLimit: 2 | 3 | 4;
};

export type ExpressThemeShape = {
  shellRadius: "xl" | "2xl";
  panelRadius: "lg" | "xl" | "2xl";
  controlRadius: "pill" | "rounded";
};

export type ClientThemeSettings = {
  version: 1;
  express?: {
    colors?: Partial<ExpressThemeColors>;
    layout?: Partial<ExpressThemeLayout>;
    shape?: Partial<ExpressThemeShape>;
  };
  appearance?: {
    mode?: "light" | "dark";
  };
}

export interface ResolvedExpressTheme {
  colors: ExpressThemeColors;
  layout: ExpressThemeLayout;
  shape: ExpressThemeShape;
  appearance: { mode: "light" | "dark" };
}

export const EXPRESS_THEME_DEFAULTS: ResolvedExpressTheme = {
  colors: {
    canvas: "#E8E9F0",
    surface: "#FFFFFF",
    softSurface: "#F7F7FA",
    ink: "#16171B",
    accent: "#E90724",
    border: "#D9DAE2",
  },
  layout: {
    density: "comfortable",
    showRecommendations: true,
    recommendationsLimit: 3,
  },
  shape: {
    shellRadius: "2xl",
    panelRadius: "xl",
    controlRadius: "pill",
  },
  appearance: { mode: "light" },
};

function removeUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(removeUndefined) as T;
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, nested]) => nested !== undefined)
        .map(([key, nested]) => [key, removeUndefined(nested)]),
    ) as T;
  }

  return value;
}

export function parseClientThemeSettings(value: unknown): ClientThemeSettings {
  const parsed = clientThemeSettingsSchema.safeParse(value);
  if (!parsed.success) return { version: 1 };

  const settings = removeUndefined(parsed.data);
  if (settings.appearance && !settings.appearance.mode) delete settings.appearance;
  return { ...settings, version: 1 };
}

export function resolveExpressTheme(value: unknown): ResolvedExpressTheme {
  const settings = parseClientThemeSettings(value).express;

  return {
    colors: { ...EXPRESS_THEME_DEFAULTS.colors, ...settings?.colors },
    layout: { ...EXPRESS_THEME_DEFAULTS.layout, ...settings?.layout },
    shape: { ...EXPRESS_THEME_DEFAULTS.shape, ...settings?.shape },
    appearance: { ...EXPRESS_THEME_DEFAULTS.appearance, ...parseClientThemeSettings(value).appearance },
  };
}
