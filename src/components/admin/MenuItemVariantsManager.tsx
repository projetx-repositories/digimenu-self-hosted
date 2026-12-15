
import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Variant, MenuItemVariant } from "@/types/variant";
import * as variantService from "@/services/variantService";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import { toast } from "sonner";

interface MenuItemVariantsManagerProps {
  menuItemId: string;
  menuItemName: string;
  onVariantsUpdated: () => void | Promise<void>;
}

const MenuItemVariantsManager: React.FC<MenuItemVariantsManagerProps> = ({
  menuItemId,
  menuItemName,
  onVariantsUpdated,
}) => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const assignedKey = queryKeys.admin.menuItemVariants(menuItemId);

  const {
    data: variants = [],
    isLoading: isLoadingVariants,
    error: variantsError,
  } = useQuery<Variant[]>({
    queryKey: queryKeys.admin.variants,
    queryFn: variantService.getVariants,
    enabled: isDialogOpen,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const {
    data: menuItemVariants = [],
    isLoading: isLoadingMenuItemVariants,
    error: menuItemVariantsError,
  } = useQuery<MenuItemVariant[]>({
    queryKey: queryKeys.admin.menuItemVariants(menuItemId),
    queryFn: () => variantService.getMenuItemVariants(menuItemId),
    enabled: isDialogOpen,
    staleTime: 30 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (!variantsError && !menuItemVariantsError) return;
    logger.error("Erreur lors du chargement des variants", {
      variantsError,
      menuItemVariantsError,
      menuItemId,
    });
    toast.error("Erreur lors du chargement des variants");
  }, [variantsError, menuItemVariantsError, menuItemId]);

  const addVariantMutation = useMutation({
    mutationFn: ({ variantId, isRequired }: { variantId: string; isRequired: boolean }) =>
      variantService.addVariantToMenuItem(menuItemId, variantId, isRequired),
    onMutate: async ({ variantId, isRequired }) => {
      await queryClient.cancelQueries({ queryKey: assignedKey });
      const previous = queryClient.getQueryData<MenuItemVariant[]>(assignedKey);
      queryClient.setQueryData<MenuItemVariant[]>(assignedKey, (items = []) => [
        ...items,
        {
          id: `pending-${variantId}`,
          menuItemId,
          variantId,
          isRequired,
          isDefaultSelected: isRequired,
          displayOrder: items.length,
          variant: variants.find((item) => item.id === variantId),
        },
      ]);
      return { previous };
    },
    onSuccess: (created, { variantId }) => {
      queryClient.setQueryData<MenuItemVariant[]>(assignedKey, (items = []) =>
        items.map((item) => item.id === `pending-${variantId}`
          ? { ...created, variant: item.variant }
          : item),
      );
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(assignedKey, context?.previous);
      logger.error("Erreur lors de l'ajout du variant", { error, menuItemId });
      toast.error("Option non ajoutée. Réessayez.");
    },
    onSettled: () => syncVariants(),
  });

  const removeVariantMutation = useMutation({
    mutationFn: (menuItemVariantId: string) => variantService.removeVariantFromMenuItem(menuItemVariantId),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: assignedKey });
      const previous = queryClient.getQueryData<MenuItemVariant[]>(assignedKey);
      queryClient.setQueryData<MenuItemVariant[]>(assignedKey, (items = []) =>
        items.filter((item) => item.id !== id),
      );
      return { previous };
    },
    onError: (error, _id, context) => {
      queryClient.setQueryData(assignedKey, context?.previous);
      logger.error("Erreur lors de la suppression du variant", { error, menuItemId });
      toast.error("Option non retirée. Réessayez.");
    },
    onSettled: () => syncVariants(),
  });

  const syncVariants = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: assignedKey }),
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.menu }),
      queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
      Promise.resolve().then(onVariantsUpdated),
    ]).catch((error) => logger.error("Erreur de synchronisation des options", { error, menuItemId }));
  };

  const handleAddVariant = (variantId: string, isRequired: boolean) => {
    addVariantMutation.mutate({ variantId, isRequired });
  };

  const handleRemoveVariant = (menuItemVariantId: string) => {
    removeVariantMutation.mutate(menuItemVariantId);
  };

  const isVariantAssigned = (variantId: string) => {
    return menuItemVariants.some(mv => mv.variantId === variantId);
  };

  const isLoading = isLoadingVariants || isLoadingMenuItemVariants;
  const isMutating = addVariantMutation.isPending || removeVariantMutation.isPending;

  // Grouper les variants par catégorie
  const variantsByCategory = variants.reduce((acc, variant) => {
    if (!acc[variant.category]) {
      acc[variant.category] = [];
    }
    acc[variant.category].push(variant);
    return acc;
  }, {} as Record<string, Variant[]>);

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Gérer les options de ${menuItemName}`}>
          Options
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Options pour {menuItemName}</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          Les options peuvent servir d’ingrédients inclus ou de suppléments. Leur type et leur effet sur le prix se règlent par groupe après leur association au plat.
        </DialogDescription>
        
        {isLoading ? (
          <div role="status" className="space-y-3 py-4">
            <p className="text-sm text-muted-foreground">Chargement des options…</p>
            <div className="h-12 rounded-md bg-muted" />
            <div className="h-12 rounded-md bg-muted" />
          </div>
        ) : variantsError || menuItemVariantsError ? (
          <div role="alert" className="space-y-3 rounded-md border p-4">
            <p className="text-sm">Impossible de charger les options de ce plat.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => {
              void queryClient.invalidateQueries({ queryKey: queryKeys.admin.variants });
              void queryClient.invalidateQueries({ queryKey: assignedKey });
            }}>Réessayer</Button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Variants actuels */}
            {menuItemVariants.length > 0 && (
              <div>
                <h4 className="mb-3 text-sm font-semibold">Options déjà associées <span className="font-normal text-muted-foreground">· {menuItemVariants.length}</span></h4>
                <div className="divide-y rounded-md border">
                  {menuItemVariants.map((mv) => (
                    <div key={mv.id} className="flex min-h-14 items-center justify-between gap-3 px-3 py-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium">{mv.variant?.name ?? "Option"}</span>
                        <span className="text-xs text-muted-foreground">{mv.variant?.category}</span>
                        {mv.variant && mv.variant.price > 0 && (
                          <span className="text-sm text-muted-foreground">+{mv.variant.price} FCFA</span>
                        )}
                        {mv.isRequired && (
                          <Badge variant="outline" className="text-xs">Obligatoire</Badge>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Retirer ${mv.variant?.name ?? "l’option"}`}
                        disabled={isMutating}
                        onClick={() => handleRemoveVariant(mv.id)}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Ajouter des variants */}
            <div>
              <h4 className="font-medium mb-3">Ajouter des options</h4>
              {Object.keys(variantsByCategory).length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  Aucun variant disponible. Créez d'abord des variants dans l'onglet "Variants".
                </p>
              ) : (
                <div className="space-y-4">
                  {Object.entries(variantsByCategory).map(([category, categoryVariants]) => (
                    <div key={category}>
                      <h5 className="mb-2 text-sm font-medium">{category}s</h5>
                      <div className="space-y-2">
                        {categoryVariants.map((variant) => {
                          const isAssigned = isVariantAssigned(variant.id);
                          
                          return (
                            <div key={variant.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
                              <div className="flex items-center space-x-3">
                                <span className="font-medium">{variant.name}</span>
                                {variant.price > 0 && (
                                  <span className="text-sm text-muted-foreground">+{variant.price} FCFA</span>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {!isAssigned && (
                                  <div className="flex items-center space-x-2">
                                    <Checkbox
                                      id={`required-${variant.id}`}
                                      disabled={isMutating}
                                      onCheckedChange={(checked) => {
                                        handleAddVariant(variant.id, checked as boolean);
                                      }}
                                    />
                                    <label htmlFor={`required-${variant.id}`} className="text-xs">
                                      Obligatoire
                                    </label>
                                    <Button
                                      size="sm"
                                      disabled={isMutating}
                                      onClick={() => handleAddVariant(variant.id, false)}
                                    >
                                      Ajouter
                                    </Button>
                                  </div>
                                )}
                                {isAssigned && (
                                  <Badge variant="secondary">Déjà ajouté</Badge>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default MenuItemVariantsManager;
