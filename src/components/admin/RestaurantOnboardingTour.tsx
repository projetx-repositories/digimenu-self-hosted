import { useEffect, useId, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, HelpCircle, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

const steps = [
  { page: "Tableau de bord", title: "Les indicateurs du service", description: "Ces cartes résument les commandes, le chiffre du jour et l’état de votre carte.", path: "/admin/dashboard", target: '[aria-labelledby="dashboard-metrics-title"]' },
  { page: "Tableau de bord", title: "Deux vues pour piloter la journée", description: "Basculez entre l’activité du jour et la disponibilité des tables.", path: "/admin/dashboard", target: '[aria-label="Vue des indicateurs"]' },
  { page: "Tableau de bord", title: "Les dernières commandes", description: "Consultez ici les commandes récentes avant d’ouvrir leur page de suivi.", path: "/admin/dashboard", target: '[aria-labelledby="recent-orders-title"]' },
  { page: "Catégories", title: "Organisez votre carte", description: "Créez une catégorie pour regrouper les plats que vos clients verront dans le menu.", path: "/admin/categories", target: '[data-admin-page-header="true"] [aria-label="Actions de la page"]' },
  { page: "Catégories", title: "Retrouvez et gérez les catégories", description: "La liste affiche leur ordre et le nombre de plats associés. Vous pourrez les modifier ici.", path: "/admin/categories", target: '[aria-labelledby="categories-list-title"]' },
  { page: "Variantes", title: "Ajoutez des options aux plats", description: "Créez ici les compositions, suppléments et accompagnements à associer ensuite aux plats.", path: "/admin/variants", target: '[data-admin-page-header="true"] [aria-label="Actions de la page"]' },
  { page: "Variantes", title: "Contrôlez vos options", description: "Retrouvez les options existantes avec leur catégorie et leur prix.", path: "/admin/variants", target: '[aria-labelledby="variants-list-title"]' },
  { page: "Menu", title: "Ajoutez un plat", description: "Ce bouton ouvre le formulaire pour renseigner son nom, sa photo, son prix et ses options.", path: "/admin/menu", target: '[data-admin-page-header="true"] [aria-label="Actions de la page"]' },
  { page: "Menu", title: "Filtrez votre carte", description: "Recherchez un plat ou filtrez par catégorie et disponibilité pour le retrouver rapidement.", path: "/admin/menu", target: '[data-admin-page-header="true"] select[aria-label="Filtrer par catégorie"]' },
  { page: "Menu", title: "Gérez les plats existants", description: "Cette liste permet de modifier un plat et de gérer sa disponibilité pendant le service.", path: "/admin/menu", target: '[aria-labelledby="menu-list-title"]' },
  { page: "Tables", title: "Créez une table", description: "Chaque table peut disposer de son propre QR code pour les commandes sur place.", path: "/admin/tables", target: '[data-admin-page-header="true"] [aria-label="Actions de la page"]' },
  { page: "Tables", title: "Retrouvez les QR codes", description: "Dans la liste, vous pouvez activer une table, modifier ses informations et télécharger son QR code.", path: "/admin/tables", target: '[aria-labelledby="tables-list-title"]' },
  { page: "Commandes", title: "Passez du service à l’historique", description: "Les commandes actives sont séparées de celles déjà terminées.", path: "/admin/orders", target: '[aria-label="Navigation des commandes"]' },
  { page: "Commandes", title: "Ciblez les commandes utiles", description: "Filtrez par statut, mode, date ou montant avant de consulter les résultats.", path: "/admin/orders", target: 'section[aria-label="Filtres des commandes"]' },
  { page: "Commandes", title: "Exportez la sélection", description: "L’export utilise les commandes correspondant aux filtres choisis.", path: "/admin/orders", target: '[data-onboarding="orders-export"]' },
  { page: "Personnalisation", title: "Choisissez un thème", description: "Sélectionnez le style des pages client et vérifiez son aperçu.", path: "/admin/personnalisation", target: '[data-theme-customization-shell="true"] > section:first-child' },
  { page: "Personnalisation", title: "Réglez les couleurs", description: "Adaptez les couleurs principale et secondaire du thème à votre établissement.", path: "/admin/personnalisation", target: '[aria-labelledby="palette-title"]' },
  { page: "Personnalisation", title: "Enregistrez le rendu", description: "Vos choix ne sont appliqués aux pages client qu’après l’enregistrement.", path: "/admin/personnalisation", target: '[data-theme-customization-shell="true"] button[type="submit"]' },
  { page: "Paramètres", title: "Modes de commande", description: "Configurez ici les services proposés aux clients et leurs conditions.", path: "/admin/settings", target: '[data-settings-tab="order-modes"]' },
  { page: "Paramètres", title: "Informations du restaurant", description: "Cet onglet rassemble l’identité et les coordonnées affichées dans l’application.", path: "/admin/settings", target: '[data-settings-tab="restaurant-profile"]' },
] as const;

type Progress = { status: "paused" | "done"; index: number };
type Rect = { top: number; left: number; width: number; height: number };

export default function RestaurantOnboardingTour() {
  const { user, restaurant } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const titleId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [pending, setPending] = useState(false);
  const key = user?.id && restaurant?.id ? `digimenu:admin-tour:v3:${user.id}:${restaurant.id}` : null;

  useEffect(() => {
    if (!key || !user?.id) return;
    try {
      const saved = window.localStorage.getItem(key);
      if (saved) {
        const progress = JSON.parse(saved) as Progress;
        if (Number.isInteger(progress.index)) setIndex(Math.min(Math.max(progress.index, 0), steps.length - 1));
        return;
      }
      if (window.localStorage.getItem(`digimenu:admin-tour:v2:${user.id}:${restaurant?.id}`)) {
        setIndex(0);
        setOpen(true);
        return;
      }
      if (window.localStorage.getItem(`digimenu:admin-tour:v1:${user.id}`) === "done") {
        window.localStorage.setItem(key, JSON.stringify({ status: "done", index: 0 }));
        return;
      }
      setIndex(0);
      setOpen(true);
    } catch { setOpen(true); }
  }, [key, user?.id, restaurant?.id]);

  const save = (status: Progress["status"], next = index) => {
    if (!key) return;
    try { window.localStorage.setItem(key, JSON.stringify({ status, index: next })); } catch { /* The visit still works. */ }
  };
  const pause = () => { save("paused"); setOpen(false); };
  const finish = () => { save("done", 0); setOpen(false); setIndex(0); };
  const move = (next: number) => { save("paused", next); setRect(null); setIndex(next); };

  useEffect(() => {
    if (open && location.pathname !== steps[index].path) navigate(steps[index].path);
  }, [open, index, location.pathname, navigate]);

  useEffect(() => {
    if (!open || location.pathname !== steps[index].path) { setRect(null); return; }
    let frame = 0;
    const measure = () => {
      const element = document.querySelector(steps[index].target);
      if (!(element instanceof HTMLElement)) { setRect(null); setPending(true); return; }
      const bounds = element.getBoundingClientRect();
      if (!bounds.width || !bounds.height) { setRect(null); setPending(true); return; }
      setPending(false);
      setRect({ top: Math.max(6, bounds.top - 6), left: Math.max(6, bounds.left - 6), width: bounds.width + 12, height: bounds.height + 12 });
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    const target = document.querySelector(steps[index].target);
    if (target instanceof HTMLElement) target.scrollIntoView({ block: "center", behavior: "instant" });
    schedule();
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener("resize", schedule); window.removeEventListener("scroll", schedule, true); };
  }, [open, index, location.pathname]);

  const step = steps[index];
  const cardStyle = typeof window === "undefined" ? undefined : window.innerWidth >= 640
    ? { top: rect ? (rect.top + rect.height + 310 < window.innerHeight
        ? rect.top + rect.height + 16
        : Math.max(72, rect.top - 294)) : "50%",
        left: rect ? Math.min(Math.max(16, rect.left), Math.max(16, window.innerWidth - 390)) : "50%",
        transform: rect ? undefined : "translate(-50%, -50%)" }
    : rect && rect.top > window.innerHeight / 2
      ? { top: 64, bottom: "auto" }
      : undefined;

  return <>
    <Button type="button" variant="ghost" size="sm" aria-label="Ouvrir la visite guidée" onClick={() => setOpen(true)} className="h-9 gap-2 text-slate-600">
      <HelpCircle className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Visite guidée</span>
    </Button>
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) pause(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className={`fixed inset-0 z-50 ${rect ? "bg-transparent" : "bg-slate-950/65"}`} />
        {rect && <div aria-hidden="true" className="pointer-events-none fixed z-[51] rounded-xl border-2 border-white shadow-[0_0_0_4px_rgba(114,47,55,0.75),0_0_0_9999px_rgba(15,23,42,0.68)]" style={rect} />}
        <Dialog.Content aria-labelledby={titleId} aria-describedby={descriptionId} className="fixed inset-x-3 bottom-3 z-[52] max-h-[min(85dvh,450px)] overflow-y-auto rounded-xl border border-[#E8E6E0] bg-[#FFFEFC] p-5 shadow-2xl outline-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200 sm:inset-x-auto sm:bottom-auto sm:w-[370px]" style={cardStyle}>
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#722F37]">{step.page} · {index + 1}/{steps.length}</p>
            <Dialog.Close aria-label="Mettre la visite en pause" className="-m-1 rounded-md p-1 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#722F37]"><X className="h-4 w-4" /></Dialog.Close>
          </div>
          <Dialog.Title id={titleId} className="mt-3 text-xl font-semibold tracking-tight text-slate-950">{step.title}</Dialog.Title>
          <Dialog.Description id={descriptionId} className="mt-2 text-sm leading-6 text-slate-600">{step.description}</Dialog.Description>
          {pending && <p className="mt-2 text-xs text-slate-500">Cette partie de la page charge encore. Vous pouvez poursuivre la visite.</p>}
          <div className="mt-5 flex gap-1" role="progressbar" aria-label="Progression de la visite" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>
            {steps.map((item, position) => <span key={item.path} className={`h-1 flex-1 rounded-full ${position <= index ? "bg-[#722F37]" : "bg-slate-200"}`} />)}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={pause}>Explorer cette page</Button>
            <div className="flex gap-2">
              {index > 0 && <Button type="button" size="sm" variant="outline" onClick={() => move(index - 1)}><ArrowLeft className="h-4 w-4" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Précédent</span></Button>}
              {index < steps.length - 1 ? <Button type="button" size="sm" onClick={() => move(index + 1)}>Suivant <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button> : <Button type="button" size="sm" onClick={finish}>Terminer</Button>}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}
