import ClientThemeFrame from "@/components/layout/ClientThemeFrame";
import { resolveExpressTheme, type ClientThemeSettings } from "@/features/client-theme/settings";
import type { ClientThemeId } from "@/features/client-theme/catalog";
import { DEFAULT_THEME, type ThemeFormValues } from "@/types/theme";

export type ClientThemePreviewPage = "order" | "tracking" | "contact";
export type ClientThemePreviewDevice = "desktop" | "mobile";

interface ClientThemePreviewProps {
  themeId: ClientThemeId;
  theme?: ThemeFormValues;
  settings?: ClientThemeSettings;
  page?: ClientThemePreviewPage;
  device?: ClientThemePreviewDevice;
  restaurantName?: string;
  currency?: string;
  compact?: boolean;
}

const PreviewOrder = ({ restaurantName, currency }: { restaurantName: string; currency: string }) => <div data-testid="client-theme-preview-order" className="min-h-full bg-[var(--client-page-bg)] p-3 text-[var(--client-text)]"><header data-testid="client-theme-preview-navigation" className="mb-3 flex items-center justify-between rounded-[var(--client-card-radius)] bg-[var(--client-heading)] px-3 py-2 text-[9px] text-[var(--client-on-heading)]"><strong>{restaurantName}</strong><span>Commander · Suivi · Contact</span></header><div data-testid="client-theme-preview-categories" className="mb-3 flex gap-1 overflow-hidden text-[8px]"><span className="rounded-[var(--client-button-radius)] bg-[var(--client-accent)] px-2 py-1 text-[var(--client-on-accent)]">Plats</span><span className="rounded-[var(--client-button-radius)] bg-[var(--client-surface)] px-2 py-1">Boissons</span></div><div className="grid grid-cols-[1fr_.55fr] gap-2"><div className="grid grid-cols-2 gap-2">{["Poulet braisé", "Madesu"].map((dish) => <article key={dish} data-testid="client-theme-preview-menu-card" className="overflow-hidden rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)]"><div className="h-10 bg-gradient-to-br from-amber-300 via-orange-300 to-emerald-300" /><div className="p-2"><h3 className="text-[9px] font-bold text-[var(--client-heading)]">{dish}</h3><p className="mt-1 text-[7px]">Saveurs de la maison</p><div className="mt-2 flex items-center justify-between"><b className="text-[8px] text-[var(--client-accent)]">4 500 {currency}</b><span className="rounded-[var(--client-button-radius)] bg-[var(--client-accent)] px-1.5 py-0.5 text-[8px] text-[var(--client-on-accent)]">+</span></div></div></article>)}</div><aside data-testid="client-theme-preview-cart" className="rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] p-2"><h3 className="text-[9px] font-bold text-[var(--client-heading)]">Mon panier</h3><div className="my-2 border-y border-[var(--client-border)] py-2 text-[7px]">Poulet braisé <b className="float-right">4 500</b></div><span className="block w-full rounded-[var(--client-button-radius)] bg-[var(--client-accent)] py-1 text-center text-[8px] font-semibold text-[var(--client-on-accent)]">Commander</span></aside></div><footer className="mt-3 rounded-[var(--client-card-radius)] bg-[var(--client-heading)] px-2 py-1 text-center text-[7px] text-[var(--client-on-heading)]">© {new Date().getFullYear()} {restaurantName}. Tous droits réservés.</footer></div>;

const PreviewTracking = () => <div data-testid="client-theme-preview-tracking" className="min-h-full bg-[var(--client-page-bg)] p-4 text-center text-[var(--client-text)]"><h2 className="text-sm font-bold text-[var(--client-heading)]">Suivi de commande</h2><p className="mt-1 text-[8px]">Votre commande avance en temps réel</p><div className="mt-4 rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] p-3 text-left"><span className="text-[8px] font-semibold text-[var(--client-heading)]">En préparation</span><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--client-soft-surface)]"><div className="h-full w-2/3 bg-[var(--client-accent)]" /></div></div></div>;

const PreviewContact = ({ restaurantName }: { restaurantName: string }) => <div data-testid="client-theme-preview-contact" className="min-h-full bg-[var(--client-page-bg)] p-4 text-[var(--client-text)]"><div className="rounded-[var(--client-card-radius)] bg-[var(--client-soft-surface)] p-3 text-center"><h2 className="text-sm font-bold text-[var(--client-heading)]">Contactez {restaurantName}</h2><p className="mt-1 text-[8px]">Une question sur votre commande ?</p></div><div className="mt-3 rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] p-3"><span className="block h-2 w-full rounded bg-[var(--client-soft-surface)]" /><span className="mt-2 block h-2 w-full rounded bg-[var(--client-soft-surface)]" /><span className="mt-3 block w-full rounded-[var(--client-button-radius)] bg-[var(--client-accent)] py-1.5 text-center text-[8px] font-semibold text-[var(--client-heading)]">Envoyer</span></div></div>;

const ClientThemePreview = ({ themeId, theme = DEFAULT_THEME, settings, page = "order", device = "desktop", restaurantName = "Votre restaurant", currency = "FCFA", compact = false }: ClientThemePreviewProps) => {
  const content = page === "tracking" ? <PreviewTracking /> : page === "contact" ? <PreviewContact restaurantName={restaurantName} /> : <PreviewOrder restaurantName={restaurantName} currency={currency} />;
  return <div data-testid={`theme-preview-${themeId}`} data-device={device} className={`${device === "mobile" ? "mx-auto max-w-[220px]" : "w-full"} ${compact ? "text-[80%]" : ""}`}><ClientThemeFrame themeId={themeId} theme={theme} expressTheme={resolveExpressTheme(settings)}>{content}</ClientThemeFrame></div>;
};

export default ClientThemePreview;
