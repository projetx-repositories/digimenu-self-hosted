import type { CSSProperties, ReactNode } from "react";
import { AlertTriangle, ArrowLeft, UtensilsCrossed } from "lucide-react";

export type RouteProblemAudience = "admin" | "client" | "public";
export type RouteProblemKind = "error" | "not-found" | "restaurant-unavailable";

interface RouteProblemScreenProps {
  audience: RouteProblemAudience;
  kind: RouteProblemKind;
  returnHref: string;
  returnLabel: string;
  restaurantName?: string | null;
  restaurantLogoUrl?: string | null;
  restaurantUnavailable?: boolean;
  clientStyle?: CSSProperties;
  technicalDetails?: ReactNode;
}

const messages: Record<RouteProblemAudience, Record<RouteProblemKind, { title: string; body: string }>> = {
  admin: {
    error: {
      title: "Oups ! Une erreur est survenue",
      body: "L’espace d’administration n’a pas pu afficher cette page. Réessayez ou retournez au tableau de bord.",
    },
    "not-found": {
      title: "Page introuvable",
      body: "Cette page n’existe pas dans l’espace d’administration ou son adresse a changé.",
    },
    "restaurant-unavailable": {
      title: "Page introuvable",
      body: "Cette page n’existe pas dans l’espace d’administration ou son adresse a changé.",
    },
  },
  client: {
    error: {
      title: "Cette page ne répond pas pour le moment",
      body: "Le menu n’a pas pu s’ouvrir. Réessayez ou revenez à la carte du restaurant.",
    },
    "not-found": {
      title: "Cette page n’existe pas",
      body: "Le lien est peut-être ancien. Vous pouvez retourner à la carte pour continuer votre commande.",
    },
    "restaurant-unavailable": {
      title: "Ce restaurant est introuvable",
      body: "Vérifiez le lien ou retournez à DigiMenu pour continuer votre visite.",
    },
  },
  public: {
    error: {
      title: "Oups ! Une erreur est survenue",
      body: "La page n’a pas pu s’afficher. Réessayez ou revenez à l’accueil de DigiMenu.",
    },
    "not-found": {
      title: "Page introuvable",
      body: "Cette adresse ne correspond à aucune page de DigiMenu.",
    },
    "restaurant-unavailable": {
      title: "Page introuvable",
      body: "Cette adresse ne correspond à aucune page de DigiMenu.",
    },
  },
};

const defaultClientStyle: CSSProperties = {
  "--client-page-bg": "#F4F3F0",
  "--client-surface": "#FFFFFF",
  "--client-text": "#24211E",
  "--client-muted": "#716B66",
  "--client-accent": "#722F37",
  "--client-on-accent": "#FFFFFF",
  "--client-border": "#E8E6E0",
  "--client-card-radius": "1rem",
  "--client-heading-font": "inherit",
  "--client-body-font": "inherit",
} as CSSProperties;

export default function RouteProblemScreen({
  audience,
  kind,
  returnHref,
  returnLabel,
  restaurantName,
  restaurantLogoUrl,
  restaurantUnavailable = false,
  clientStyle,
  technicalDetails,
}: RouteProblemScreenProps) {
  const { title, body } = messages[audience][kind];
  const isClient = audience === "client";

  if (isClient) {
    return (
      <main
        className="flex min-h-[100svh] items-center justify-center bg-[var(--client-page-bg)] px-4 py-10 text-[var(--client-text)] sm:px-6"
        style={{ ...defaultClientStyle, ...clientStyle }}
      >
        <section className="w-full max-w-3xl overflow-hidden rounded-[var(--client-theme-shell-radius,var(--client-card-radius))] border border-[var(--client-border)] bg-[var(--client-surface)] shadow-sm">
          <header className="flex items-center gap-3 border-b border-[var(--client-border)] px-5 py-4 sm:px-7">
            {restaurantLogoUrl ? (
              <img src={restaurantLogoUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--client-accent)] text-[var(--client-on-accent)]">
                <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <span className="truncate font-semibold" style={{ fontFamily: "var(--client-heading-font)" }}>
              {restaurantName || "Carte du restaurant"}
            </span>
          </header>

          <div className="grid gap-8 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-10">
            <div className="max-w-xl">
              <p className="mb-3 text-sm font-medium text-[var(--client-muted)]">
                {kind === "error" ? "Service momentanément indisponible" : kind === "restaurant-unavailable" ? "Restaurant introuvable" : "Erreur 404"}
              </p>
              <h1 className="text-3xl font-semibold leading-tight sm:text-4xl" style={{ fontFamily: "var(--client-heading-font)" }}>
                {title}
              </h1>
              <p className="mt-4 max-w-lg text-base leading-7 text-[var(--client-muted)]" style={{ fontFamily: "var(--client-body-font)" }}>
                {body}
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a
                  href={returnHref}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--client-button-radius,0.5rem)] bg-[var(--client-accent)] px-5 font-medium text-[var(--client-on-accent)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--client-accent)] focus-visible:ring-offset-2"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {restaurantUnavailable ? "Accueil DigiMenu" : returnLabel}
                </a>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="min-h-11 rounded-[var(--client-button-radius,0.5rem)] border border-[var(--client-border)] px-5 font-medium transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--client-accent)] focus-visible:ring-offset-2"
                >
                  Réessayer
                </button>
              </div>
            </div>
            <div aria-hidden="true" className="hidden select-none text-[5.5rem] font-semibold leading-none text-[var(--client-accent)] opacity-10 sm:block">
              {kind === "error" ? "…" : "404"}
            </div>
          </div>
        </section>
      </main>
    );
  }

  const isAdmin = audience === "admin";
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F5F4] px-4 py-10 text-[#242424] sm:px-6">
      <section className="w-full max-w-lg rounded-xl border border-[#E7E5E4] bg-white p-6 shadow-sm sm:p-9">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#722F37] text-white">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold">DigiMenu</p>
            <p className="text-sm text-[#6B6866]">{isAdmin ? "Espace restaurateur" : "Service DigiMenu"}</p>
          </div>
        </div>
        <p className="text-sm font-medium text-[#722F37]">{kind === "not-found" ? "Erreur 404" : "Une difficulté est survenue"}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-3 leading-7 text-[#625F5D]">{body}</p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 rounded-md bg-[#722F37] px-5 font-medium text-white transition-colors hover:bg-[#5F252D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#722F37] focus-visible:ring-offset-2"
          >
            Réessayer
          </button>
          <a
            href={returnHref}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-[#D6D3D1] px-5 font-medium text-[#33302E] transition-colors hover:bg-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#722F37] focus-visible:ring-offset-2"
          >
            {returnLabel}
          </a>
        </div>
        {technicalDetails ? <div className="mt-6">{technicalDetails}</div> : null}
      </section>
    </main>
  );
}
