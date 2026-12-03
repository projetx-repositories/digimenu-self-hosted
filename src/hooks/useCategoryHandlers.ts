
import { toast } from "@/components/ui/sonner";
import * as menuService from "@/services/menuService";
import { CategoryFormValues } from "@/components/admin/CategoryForm";

export function useCategoryHandlers(refreshMenu: () => Promise<void>) {
  const handleAddCategory = async (values: CategoryFormValues) => {
    try {
      await menuService.createCategory({
        name: values.name,
        order: values.order,
      });
      toast.success("Catégorie ajoutée avec succès");
      refreshMenu();
    } catch (error) {
      toast.error("Erreur lors de l'ajout de la catégorie");
    }
  };

  const handleUpdateCategory = async (values: CategoryFormValues) => {
    try {
      if (!values.id) {
        throw new Error("ID de la catégorie manquant");
      }
      await menuService.updateCategory({
        id: values.id,
        name: values.name,
        order: values.order,
      });
      toast.success("Catégorie mise à jour avec succès");
      refreshMenu();
    } catch (error) {
      toast.error("Erreur lors de la mise à jour de la catégorie");
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    try {
      await menuService.deleteCategory(categoryId);
      toast.success("Catégorie supprimée avec succès");
      refreshMenu();
    } catch (error) {
      toast.error("Erreur lors de la suppression de la catégorie");
    }
  };

  return {
    handleAddCategory,
    handleUpdateCategory,
    handleDeleteCategory
  };
}
