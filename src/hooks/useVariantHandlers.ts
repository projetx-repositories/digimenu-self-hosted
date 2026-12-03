
import { toast } from "@/components/ui/sonner";
import * as variantService from "@/services/variantService";
import { VariantFormValues } from "@/components/admin/VariantForm";
import { Variant } from "@/types/variant";

export function useVariantHandlers(refreshVariants: () => Promise<void>) {
  const handleAddVariant = async (values: VariantFormValues) => {
    try {
      await variantService.createVariant({
        name: values.name,
        price: values.price,
        category: values.category,
      });
      toast.success("Variant ajouté avec succès");
      refreshVariants();
    } catch (error) {
      toast.error("Erreur lors de l'ajout du variant");
    }
  };

  const handleUpdateVariant = async (variant: Variant) => {
    try {
      await variantService.updateVariant(variant);
      toast.success("Variant mis à jour avec succès");
      refreshVariants();
    } catch (error) {
      toast.error("Erreur lors de la mise à jour du variant");
    }
  };

  const handleDeleteVariant = async (variantId: string) => {
    try {
      await variantService.deleteVariant(variantId);
      toast.success("Variant supprimé avec succès");
      refreshVariants();
    } catch (error) {
      toast.error("Erreur lors de la suppression du variant");
    }
  };

  return {
    handleAddVariant,
    handleUpdateVariant,
    handleDeleteVariant
  };
}
