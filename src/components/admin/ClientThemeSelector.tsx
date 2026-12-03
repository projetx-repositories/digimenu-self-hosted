import { ArrowRight, Monitor } from "lucide-react";
import { Link } from "react-router-dom";
import { clientThemeCatalog, type ClientThemeId } from "@/features/client-theme/catalog";
import type { ThemeFormValues } from "@/types/theme";
import type { ClientThemeSettings } from "@/features/client-theme/settings";
import { useClientThemeCatalog } from "@/hooks/useClientThemeCatalog";
import type { ManagedClientTheme } from "@/services/clientThemeCatalogService";
import ClientThemeCard, { type ClientThemeCardTheme } from "@/components/admin/ClientThemeCard";

interface ClientThemeSelectorProps {
  selectedThemeId: ClientThemeId;
  onApply: (themeId: ClientThemeId, tokens: ThemeFormValues) => void;
  previewUrl?: string;
  disabled?: boolean;
  presentation?: "gallery" | "compact";
  previewTheme?: ThemeFormValues;
  previewSettings?: ClientThemeSettings;
}

const themeFeatures: Record<ClientThemeId, string[]> = {
  classic: ["Présentation classique", "Navigation familière", "Couleurs de marque"],
  "express-red": ["Panier latéral", "Commande rapide", "Couleurs de marque"],
  "cafe-peach": ["Sidebar client", "Panier latéral", "Recherche intégrée"],
};

export function toClientThemeCardTheme(theme: ManagedClientTheme): ClientThemeCardTheme {
  return {
    id: theme.themeId,
    label: theme.label,
    description: theme.description,
    features: themeFeatures[theme.themeId],
  };
}

const ClientThemeSelector = ({
  selectedThemeId,
  onApply,
  previewUrl,
  disabled = false,
  presentation = "gallery",
}: ClientThemeSelectorProps) => {
  const { data: themes = [], isLoading } = useClientThemeCatalog();

  return (
    <section aria-labelledby="client-theme-selector-title" className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
            <Monitor className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="client-theme-selector-title" className="text-lg font-semibold text-slate-950">
              Thème des pages client
            </h2>
            <p className="mt-0.5 max-w-2xl text-sm leading-5 text-muted-foreground">
              Choisissez une base fixe pour vos pages client.
            </p>
          </div>
        </div>

        <Link
          to="/admin/personnalisation/themes"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
        >
          Voir plus de thèmes <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2" aria-label="Chargement des thèmes" aria-busy="true">
          {[0, 1].map((item) => <div key={item} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}
        </div>
      ) : themes.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2">
          {themes.map((theme) => {
            const definition = clientThemeCatalog[theme.themeId];
            return (
              <ClientThemeCard
                key={theme.themeId}
                theme={toClientThemeCardTheme(theme)}
                isActive={selectedThemeId === theme.themeId}
                previewUrl={previewUrl}
                previewImageUrl={theme.previewImageUrl}
                previewAlt={theme.previewAlt}
                disabled={disabled}
                presentation={presentation}
                onSelect={() => onApply(theme.themeId, definition.tokens)}
              />
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-sm text-slate-600">
          Aucun thème disponible pour le moment.
        </p>
      )}
    </section>
  );
};

export default ClientThemeSelector;
