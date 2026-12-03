import type { ClientThemeSettings, ResolvedExpressTheme } from "@/features/client-theme/settings";
import { resolveExpressTheme } from "@/features/client-theme/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ExpressThemeSettingsFormProps {
  value?: ClientThemeSettings;
  onChange: (value: ClientThemeSettings) => void;
  disabled?: boolean;
}

const colorFields: Array<{ key: keyof ResolvedExpressTheme["colors"]; label: string }> = [
  { key: "accent", label: "Couleur d'accent Express" },
  { key: "ink", label: "Couleur du texte Express" },
  { key: "canvas", label: "Couleur du fond extérieur" },
  { key: "surface", label: "Couleur des panneaux" },
  { key: "softSurface", label: "Couleur des zones secondaires" },
  { key: "border", label: "Couleur des bordures" },
];

const ExpressThemeSettingsForm = ({ value, onChange, disabled = false }: ExpressThemeSettingsFormProps) => {
  const resolved = resolveExpressTheme(value);

  const emit = (next: ResolvedExpressTheme) => {
    onChange({
      version: 1,
      express: {
        colors: next.colors,
        layout: next.layout,
        shape: next.shape,
      },
    });
  };

  const setColor = (key: keyof ResolvedExpressTheme["colors"], color: string) => {
    emit({ ...resolved, colors: { ...resolved.colors, [key]: color } });
  };

  const setLayout = <Key extends keyof ResolvedExpressTheme["layout"],>(
    key: Key,
    setting: ResolvedExpressTheme["layout"][Key],
  ) => emit({ ...resolved, layout: { ...resolved.layout, [key]: setting } });

  const setShape = <Key extends keyof ResolvedExpressTheme["shape"],>(
    key: Key,
    setting: ResolvedExpressTheme["shape"][Key],
  ) => emit({ ...resolved, shape: { ...resolved.shape, [key]: setting } });

  return (
    <Card className="border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg">Réglages Commande express</CardTitle>
        <CardDescription>
          Personnalisez le thème préconçu sans casser sa structure ni ses performances.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {colorFields.map(({ key, label }) => (
              <label key={key} className="space-y-2 text-sm font-medium text-slate-700">
                <span>{label}</span>
                <span className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={label}
                    value={resolved.colors[key]}
                    disabled={disabled}
                    onChange={(event) => setColor(key, event.target.value)}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                  />
                  <span className="font-mono text-xs uppercase text-slate-500">{resolved.colors[key]}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-2 text-sm font-medium text-slate-700">
              <span>Densité</span>
              <select
                value={resolved.layout.density}
                disabled={disabled}
                onChange={(event) => setLayout("density", event.target.value as ResolvedExpressTheme["layout"]["density"])}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3"
              >
                <option value="comfortable">Confortable</option>
                <option value="compact">Compacte</option>
              </select>
            </label>
            <label className="space-y-2 text-sm font-medium text-slate-700">
              <span>Arrondi des panneaux</span>
              <select
                value={resolved.shape.panelRadius}
                disabled={disabled}
                onChange={(event) => setShape("panelRadius", event.target.value as ResolvedExpressTheme["shape"]["panelRadius"])}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3"
              >
                <option value="lg">Modéré</option>
                <option value="xl">Grand</option>
                <option value="2xl">Très grand</option>
              </select>
            </label>
            <label className="space-y-2 text-sm font-medium text-slate-700">
              <span>Forme des commandes</span>
              <select
                value={resolved.shape.controlRadius}
                disabled={disabled}
                onChange={(event) => setShape("controlRadius", event.target.value as ResolvedExpressTheme["shape"]["controlRadius"])}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3"
              >
                <option value="pill">Pilule</option>
                <option value="rounded">Arrondie</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-5 rounded-xl bg-slate-50 p-4">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={resolved.layout.showRecommendations}
                disabled={disabled}
                onChange={(event) => setLayout("showRecommendations", event.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Afficher les meilleurs accompagnements
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <span>Nombre affiché</span>
              <select
                value={resolved.layout.recommendationsLimit}
                disabled={disabled || !resolved.layout.showRecommendations}
                onChange={(event) => setLayout("recommendationsLimit", Number(event.target.value) as 2 | 3 | 4)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3"
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
          </div>
        </div>

        <div
          className="rounded-3xl p-3"
          style={{ backgroundColor: resolved.colors.canvas }}
          aria-label="Aperçu du thème Express"
        >
          <div className="rounded-2xl p-3 shadow-sm" style={{ backgroundColor: resolved.colors.surface, color: resolved.colors.ink }}>
            <div className="mb-3 flex gap-1">
              <span className="rounded-full px-3 py-1 text-[10px] text-white" style={{ backgroundColor: resolved.colors.ink }}>Plats</span>
              <span className="rounded-full px-3 py-1 text-[10px]" style={{ backgroundColor: resolved.colors.softSurface }}>Boissons</span>
            </div>
            <div className="grid grid-cols-[72px_1fr] gap-3 rounded-xl p-2" style={{ backgroundColor: resolved.colors.softSurface }}>
              <div className="aspect-square rounded-xl" style={{ backgroundColor: resolved.colors.accent }} />
              <div className="space-y-2 py-1">
                <div className="h-2 w-4/5 rounded-full" style={{ backgroundColor: resolved.colors.ink }} />
                <div className="h-2 w-3/5 rounded-full" style={{ backgroundColor: resolved.colors.border }} />
                <div className="h-6 w-full rounded-full" style={{ backgroundColor: resolved.colors.accent }} />
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ExpressThemeSettingsForm;
