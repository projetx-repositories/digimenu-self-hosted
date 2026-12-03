
import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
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
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.menuItemVariants(menuItemId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.menu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
      ]);
      await Promise.resolve(onVariantsUpdated());
    },
    onError: (error) => {
      logger.error("Erreur lors de l'ajout du variant", { error, menuItemId });
      toast.error("Erreur lors de l'ajout du variant");
    },
  });

  const removeVariantMutation = useMutation({
    mutationFn: (menuItemVariantId: string) => variantService.removeVariantFromMenuItem(menuItemVariantId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.menuItemVariants(menuItemId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.menu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
      ]);
      await Promise.resolve(onVariantsUpdated());
    },
    onError: (error) => {
      logger.error("Erreur lors de la suppression du variant", { error, menuItemId });
      toast.error("Erreur lors de la suppression du variant");
    },
  });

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
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Options pour {menuItemName}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Les options peuvent servir d’ingrédients inclus ou de suppléments. Leur type et leur effet sur le prix se règlent par groupe après leur association au plat.
        </p>
        
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sapidite-or"></div>
            <span className="ml-2">Chargement...</span>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Variants actuels */}
            {menuItemVariants.length > 0 && (
              <div>
                <h4 className="font-medium mb-3">Options déjà associées</h4>
                <div className="space-y-2">
                  {menuItemVariants.map((mv) => (
                    <div key={mv.id} className="flex items-center justify-between p-3 border rounded">
                      <div className="flex items-center space-x-3">
                        <span className="font-medium">{mv.variant?.name}</span>
                        <Badge variant="outline">{mv.variant?.category}</Badge>
                        {mv.variant && mv.variant.price > 0 && (
                          <span className="text-sm text-gray-600">+{mv.variant.price} FCFA</span>
                        )}
                        {mv.isRequired && (
                          <Badge variant="destructive" className="text-xs">Obligatoire</Badge>
                        )}
                      </div>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={isMutating}
                        onClick={() => handleRemoveVariant(mv.id)}
                      >
                        <Trash2 className="h-4 w-4" />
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
                <p className="text-gray-500 text-center py-4">
                  Aucun variant disponible. Créez d'abord des variants dans l'onglet "Variants".
                </p>
              ) : (
                <div className="space-y-4">
                  {Object.entries(variantsByCategory).map(([category, categoryVariants]) => (
                    <div key={category}>
                      <h5 className="font-medium text-sm text-gray-700 mb-2">{category}s</h5>
                      <div className="space-y-2">
                        {categoryVariants.map((variant) => {
                          const isAssigned = isVariantAssigned(variant.id);
                          
                          return (
                            <div key={variant.id} className="flex items-center justify-between p-2 border rounded bg-gray-50">
                              <div className="flex items-center space-x-3">
                                <span className="font-medium">{variant.name}</span>
                                {variant.price > 0 && (
                                  <span className="text-sm text-gray-600">+{variant.price} FCFA</span>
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
