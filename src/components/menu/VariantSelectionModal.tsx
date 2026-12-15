
import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MenuItem } from "@/components/menu/MenuItemCard";
import type { SelectedVariant } from "@/types/variant";
import { useQuery } from "@tanstack/react-query";
import { useTenant } from "@/contexts/TenantContext";
import { resolveClientThemeStyleTokens, toClientThemeCssVariables } from "@/features/client-theme/styleTokens";
import { getMenuItemComposition } from "@/services/menuCompositionService";
import { getInitialCompositionSelection, validateCompositionSelection } from "@/features/menu-composition/rules";
import type { MenuItemVariantGroup } from "@/features/menu-composition/types";

interface VariantSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  menuItem: MenuItem;
  onAddToCart: (item: MenuItem, selectedVariants: SelectedVariant[]) => void;
}

const VariantSelectionModal: React.FC<VariantSelectionModalProps> = ({
  isOpen,
  onClose,
  menuItem,
  onAddToCart,
}) => {
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([]);
  const { clientTheme, expressTheme, theme } = useTenant();
  const dialogThemeStyle = toClientThemeCssVariables(resolveClientThemeStyleTokens(clientTheme, theme, expressTheme));

  const {
    data: groups = [],
    isLoading,
    error,
  } = useQuery<MenuItemVariantGroup[]>({
    queryKey: ["client", "menu-item-composition", menuItem.id],
    queryFn: () => getMenuItemComposition(menuItem.id),
    enabled: isOpen && !!menuItem.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (isOpen && !isLoading) setSelectedVariantIds(getInitialCompositionSelection(groups));
  }, [isOpen, isLoading, groups, menuItem.id]);

  const validation = validateCompositionSelection(groups, selectedVariantIds, menuItem.price);
  const selectedVariants = groups.flatMap((group) => group.options
    .filter((option) => validation.selectedVariantIds.includes(option.variantId))
    .map((option): SelectedVariant => ({
      variantId: option.variantId,
      name: option.name,
      price: group.optionType !== "composition" ? Math.max(0, option.price) : 0,
    })));

  const handleVariantToggle = (group: MenuItemVariantGroup, variantId: string) => {
    if (!group.allowsCustomerSelection) return;
    setSelectedVariantIds((current) => {
      const selected = new Set(current);
      const groupIds = new Set(group.options.map((option) => option.variantId));
      const selectedInGroup = group.options.filter((option) => selected.has(option.variantId));
      if (selected.has(variantId)) {
        if (selectedInGroup.length <= group.minSelections) return current;
        selected.delete(variantId);
      } else {
        if (group.maxSelections === 1) groupIds.forEach((id) => selected.delete(id));
        else if (selectedInGroup.length >= group.maxSelections) return current;
        selected.add(variantId);
      }
      return Array.from(selected);
    });
  };

  const handleAddToCart = () => {
    if (!validation.valid) return;
    onAddToCart(menuItem, selectedVariants);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent style={dialogThemeStyle} className="max-h-[80vh] overflow-y-auto border-[var(--client-border)] bg-[var(--client-surface)] text-[var(--client-text)] sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            {/* <span>Personnaliser</span> */}
            <span className="text-[var(--client-heading)]">{menuItem.name}</span>
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[var(--client-accent)]"></div>
            <span className="ml-2">Chargement...</span>
          </div>
        ) : error ? (
          <div className="text-center py-6">
            <p className="text-red-600">Erreur lors du chargement des options de ce plat.</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-[var(--client-muted)]">Aucune option à choisir pour ce plat.</p>
            <Button 
              className="mt-4 bg-[var(--client-accent)] text-[var(--client-on-accent)] hover:brightness-95"
              onClick={() => onAddToCart(menuItem, [])}
            >
              Ajouter au panier - {menuItem.price.toLocaleString()} FCFA
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <fieldset key={group.id} className="space-y-3 rounded-xl border border-[var(--client-border)] p-4">
                <legend className="px-1 font-semibold text-[var(--client-heading)]">{group.category}</legend>
                <p className="text-xs text-[var(--client-muted)]">
                  {group.optionType === "composition"
                    ? "Composition incluse : retirer un ingrédient ne change pas le prix."
                    : "Supplément payant : le prix indiqué s’ajoute au plat."}
                  {group.allowsCustomerSelection && ` ${group.minSelections} à ${group.maxSelections} choix.`}
                  {!group.allowsCustomerSelection && " Choix fixé par le restaurant."}
                </p>
                <div className="space-y-2">
                  {group.options.map((option) => {
                    const isSelected = validation.selectedVariantIds.includes(option.variantId);
                    return (
                      <label key={option.linkId} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--client-border)] p-3 hover:bg-[var(--client-soft-surface)]">
                        <div className="flex items-center space-x-3">
                          <Checkbox
                            checked={isSelected}
                            disabled={!group.allowsCustomerSelection}
                            aria-label={option.name}
                            onCheckedChange={() => handleVariantToggle(group, option.variantId)}
                          />
                          <span className="font-medium">{option.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="whitespace-nowrap font-medium text-[var(--client-accent)]">
                            {group.optionType !== "composition" && option.price > 0
                              ? `+${option.price.toLocaleString()} FCFA`
                              : "Inclus"}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            <div className="border-t pt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="font-semibold">Total:</span>
                <span className="text-xl font-bold text-[var(--client-accent)]">
                  {validation.total.toLocaleString()} FCFA
                </span>
              </div>

              <Button 
                className="w-full bg-[var(--client-accent)] text-[var(--client-on-accent)] hover:brightness-95"
                onClick={handleAddToCart}
                disabled={!validation.valid}
              >
                {validation.valid
                  ? "Ajouter au panier"
                  : "Vérifiez les choix obligatoires"
                }
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default VariantSelectionModal;
