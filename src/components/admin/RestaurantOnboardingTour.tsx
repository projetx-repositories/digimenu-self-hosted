import { useEffect, useState } from "react";
import { HelpCircle, ArrowLeft, ArrowRight, LayoutDashboard, UtensilsCrossed, ShoppingCart, Table2, Palette, Settings, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";

const steps = [
  { title: "Bienvenue dans votre espace", description: "Cette visite vous présente les pages utiles pour préparer votre établissement et suivre son activité.", href: "/admin/dashboard", page: "Découvrir l’espace", icon: LayoutDashboard },
  { title: "Votre tableau de bord", description: "Retrouvez ici une vue d’ensemble de vos commandes, de votre carte et de votre activité.", href: "/admin/dashboard", page: "Tableau de bord", icon: LayoutDashboard },
  { title: "Créez votre menu", description: "Ajoutez vos plats, leurs prix, leurs photos et organisez-les en catégories.", href: "/admin/menu", page: "Gérer le menu", icon: UtensilsCrossed },
  { title: "Suivez les commandes", description: "Consultez les nouvelles commandes et mettez à jour leur état depuis cet espace.", href: "/admin/orders", page: "Voir les commandes", icon: ShoppingCart },
  { title: "Configurez vos tables", description: "Gérez vos tables et préparez les QR codes pour permettre à vos clients d’accéder au menu.", href: "/admin/tables", page: "Gérer les tables", icon: Table2 },
  { title: "Personnalisez votre espace client", description: "Choisissez l’apparence de votre menu pour l’accorder à votre établissement.", href: "/admin/personnalisation", page: "Personnaliser le menu", icon: Palette },
  { title: "Complétez vos paramètres", description: "Renseignez les informations et les modes de commande de votre établissement.", href: "/admin/settings", page: "Ouvrir les paramètres", icon: Settings },
];

export default function RestaurantOnboardingTour() {
  const { user, restaurant } = useAuth();
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const storageKey = user?.id ? `digimenu:admin-tour:v1:${user.id}` : null;

  useEffect(() => {
    if (!storageKey || !restaurant) return;
    try {
      if (window.localStorage.getItem(storageKey) !== "done") setOpen(true);
    } catch {
      setOpen(true);
    }
  }, [storageKey, restaurant]);

  const finish = () => {
    if (storageKey) {
      try { window.localStorage.setItem(storageKey, "done"); } catch { /* Tour remains dismissible for this session. */ }
    }
    setOpen(false);
    setStepIndex(0);
  };

  const currentStep = steps[stepIndex];
  const StepIcon = currentStep.icon;

  return <>
    <Button type="button" variant="ghost" size="sm" onClick={() => { setStepIndex(0); setOpen(true); }} className="h-9 gap-2 text-slate-600">
      <HelpCircle aria-hidden="true" /> <span className="hidden sm:inline">Visite guidée</span>
    </Button>
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) finish(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#E8E6E0] bg-[#FFFEFC] sm:max-w-md">
        <DialogHeader className="pr-7 text-left">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl border border-[#E7D9DA] bg-[#F6EFEF] text-[#722F37]"><StepIcon aria-hidden="true" /></div>
          <p className="text-xs font-medium text-slate-500">Visite guidée · Étape {stepIndex + 1} sur {steps.length}</p>
          <DialogTitle className="text-xl text-slate-950">{currentStep.title}</DialogTitle>
          <DialogDescription className="text-sm leading-6 text-slate-600">{currentStep.description}</DialogDescription>
        </DialogHeader>
        <Link to={currentStep.href} onClick={() => setOpen(false)} className="inline-flex w-fit items-center gap-2 rounded-md text-sm font-medium text-[#722F37] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#722F37]/40">
          {currentStep.page}<ExternalLink className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div className="flex gap-1.5" aria-hidden="true">{steps.map((step, index) => <span key={step.title} className={`h-1 flex-1 rounded-full ${index <= stepIndex ? "bg-[#722F37]" : "bg-[#E8E6E0]"}`} />)}</div>
        <DialogFooter className="flex-row justify-between gap-2 sm:space-x-0">
          <Button type="button" variant="ghost" onClick={finish}>Passer la visite</Button>
          <div className="flex gap-2">
            {stepIndex > 0 && <Button type="button" variant="outline" onClick={() => setStepIndex((index) => index - 1)}><ArrowLeft aria-hidden="true" /> Précédent</Button>}
            {stepIndex < steps.length - 1
              ? <Button type="button" onClick={() => setStepIndex((index) => index + 1)}>Suivant <ArrowRight aria-hidden="true" /></Button>
              : <Button type="button" onClick={finish}>Terminer</Button>}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
