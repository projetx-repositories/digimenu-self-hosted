import { Save } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface MenuItemFormActionsProps {
  formId: string;
  isSubmitting: boolean;
  mode: "add" | "edit";
  disabled?: boolean;
}

const MenuItemFormActions = ({ formId, isSubmitting, mode, disabled = false }: MenuItemFormActionsProps) => (
  <div className="sticky bottom-0 z-20 mt-6 border-t border-border bg-[#FCFCFA] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-18px_rgba(15,23,42,0.3)] sm:rounded-b-md sm:px-5">
    <div className="flex items-center justify-between gap-3">
      <p className="hidden text-sm text-muted-foreground md:block">
        {mode === "add" ? "Vous pourrez ajouter les options après la création du plat." : "Les informations et les accompagnements sont enregistrés ensemble."}
      </p>
      <div className="flex w-full items-center justify-end gap-2 md:w-auto">
        <Button asChild variant="ghost" className="min-h-11 shrink-0">
          <Link to="/admin/menu">Annuler</Link>
        </Button>
        <Button type="submit" form={formId} disabled={disabled || isSubmitting} className="min-h-11 min-w-0 flex-1 sm:min-w-52 sm:flex-none">
          <Save className="mr-2 h-4 w-4" aria-hidden="true" />
          {isSubmitting ? "Enregistrement…" : mode === "add" ? "Ajouter le plat" : "Enregistrer les modifications"}
        </Button>
      </div>
    </div>
  </div>
);

export default MenuItemFormActions;
