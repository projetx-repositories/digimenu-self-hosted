
import { toast } from "@/components/ui/sonner";
import * as menuService from "@/services/menuService";
import { MenuItemFormValues } from "@/components/admin/MenuItemForm";

export function useMenuHandlers(refreshMenu: () => Promise<void>, restaurantId: string) {
  const handleAddMenuItem = async (values: MenuItemFormValues) => {
    try {
      await menuService.createMenuItem({
        name: values.name,
        description: values.description,
        price: values.price,
        image: values.image,
        categoryId: values.categoryId,
        is_signature: values.is_signature,
      }, restaurantId);
      toast.success("Plat ajouté avec succès");
      refreshMenu();
    } catch (error) {
      toast.error("Erreur lors de l'ajout du plat");
    }
  };

  const handleUpdateMenuItem = async (values: MenuItemFormValues) => {
    try {
      if (!values.id) {
        throw new Error("ID du plat manquant");
      }
      await menuService.updateMenuItem({
        id: values.id,
        name: values.name,
        description: values.description,
        price: values.price,
        image: values.image,
        categoryId: values.categoryId,
        restaurant_id: restaurantId,
        is_signature: values.is_signature,
      });
      toast.success("Plat mis à jour avec succès");
      refreshMenu();
    } catch (error) {
      toast.error("Erreur lors de la mise à jour du plat");
    }
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    try {
      const result = await menuService.deleteMenuItem(itemId);
      
      toast(result.message, {
        description: result.deactivated ? "Le plat reste visible dans l'historique des commandes" : "",
      });
      
      refreshMenu();
    } catch (error) {
      toast.error("Erreur lors de la suppression du plat");
    }
  };

  const handleToggleSignature = async (itemId: string, isSignature: boolean) => {
    try {
      await menuService.toggleSignatureDish(itemId, isSignature, restaurantId);
      toast.success(isSignature ? "Plat ajouté aux signatures" : "Plat retiré des signatures");
      refreshMenu();
    } catch (error) {
      toast.error("Erreur lors de la modification du statut signature");
    }
  };

  return {
    handleAddMenuItem,
    handleUpdateMenuItem,
    handleDeleteMenuItem,
    handleToggleSignature
  };
}
