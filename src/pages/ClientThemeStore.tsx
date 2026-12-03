import { useMemo, useState } from "react";
import { ArrowLeft, Palette, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import PageLayout from "@/components/layouts/PageLayout";
import ClientThemeCard from "@/components/admin/ClientThemeCard";
import { toClientThemeCardTheme } from "@/components/admin/ClientThemeSelector";
import { resolveClientTheme } from "@/features/client-theme/catalog";
import { useClientThemeCatalog } from "@/hooks/useClientThemeCatalog";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

const ClientThemeStore = () => {
  const { restaurant } = useAuth();
  const navigate = useNavigate();
  const { data: themes = [], isLoading } = useClientThemeCatalog();
  const [query, setQuery] = useState("");
  const activeThemeId = resolveClientTheme(restaurant?.client_theme_id);
  const previewUrl = restaurant?.slug ? `/r/${restaurant.slug}/commander` : undefined;

  const entries = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fr");
    if (!normalizedQuery) return themes;

    return themes.filter((theme) => [theme.label, theme.description]
      .join(" ")
      .toLocaleLowerCase("fr")
      .includes(normalizedQuery));
  }, [query, themes]);

  return (
    <PageLayout
      title="Store des thèmes"
      description="Explorez les expériences disponibles pour vos pages Commande, Suivi et Contact."
      icon={Palette}
      action={(
        <Link
          to="/admin/personnalisation"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Retour à la personnalisation
        </Link>
      )}
    >
      <section className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="relative block w-full sm:max-w-md">
            <span className="sr-only">Rechercher un thème</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Rechercher un thème"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher par nom ou expérience"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            />
          </label>
        </div>

        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Chargement des thèmes" aria-busy="true">
            {[0, 1].map((item) => <div key={item} className="h-96 animate-pulse rounded-2xl bg-slate-100" />)}
          </div>
        ) : entries.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {entries.map((theme) => (
              <ClientThemeCard
                key={theme.themeId}
                theme={toClientThemeCardTheme(theme)}
                isActive={theme.themeId === activeThemeId}
                previewUrl={previewUrl}
                previewImageUrl={theme.previewImageUrl}
                previewAlt={theme.previewAlt}
                selectLabel="Personnaliser"
                onSelect={() => navigate("/admin/personnalisation")}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <h2 className="text-base font-semibold text-slate-900">Aucun thème ne correspond à votre recherche.</h2>
            <p className="mt-1 text-sm text-slate-500">Essayez un autre mot ou réinitialisez la recherche.</p>
            {query ? (
              <Button type="button" variant="outline" className="mt-5" onClick={() => setQuery("")}>
                Effacer la recherche
              </Button>
            ) : null}
          </div>
        )}
      </section>
    </PageLayout>
  );
};

export default ClientThemeStore;
