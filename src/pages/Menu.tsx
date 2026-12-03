
import MenuTab from "@/components/admin/MenuTab";
import MenuLoadingSkeleton from "@/components/admin/MenuLoadingSkeleton";
import * as menuService from '@/services/menuService';
import { toast } from "sonner";
import { useEffect } from "react";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import { useAuth } from "@/contexts/AuthContext";

const MenuPage = () => {
    const { isAdmin, restaurantId } = useAuth();
    const queryClient = useQueryClient();
  
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);
  
    const { data, isLoading } = useQuery({
        queryKey: queryKeys.admin.menuByRestaurant(restaurantId ?? "pending"),
        queryFn: () => menuService.getAdminMenu(restaurantId!),
        enabled: isAdmin && Boolean(restaurantId),
    });

    const refresh = () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.menu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.categories }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.categoriesPage }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.categoriesAndMenu }),
        queryClient.invalidateQueries({ queryKey: queryKeys.client.signatureDishes }),
      ]);

    const handleDeleteMenuItem = async (id: string) => {
        try {
            const result = await menuService.deleteMenuItem(id);
            toast.success(result.message);
            if (result.deactivated) {
                toast.info("Le plat reste visible dans l'historique des commandes");
            }
            refresh();
        } catch (error) {
            logger.error("Error deleting item", { error, itemId: id });
            toast.error("Erreur lors de la suppression");
        }
    };

    const handleAvailability = async (itemId: string, available: boolean) => {
        try {
            if (!restaurantId) throw new Error("Restaurant introuvable");
            await menuService.setMenuAvailability(itemId, restaurantId, available);
            await refresh();
            toast.success(available ? "Plat remis en service" : "Plat retiré de la carte client");
        } catch (error) {
            logger.error("Modification de disponibilité impossible", { error, itemId });
            toast.error("La disponibilité du plat n’a pas pu être modifiée.");
        }
    };

    const handleToggleSignature = async (itemId: string, isSignature: boolean) => {
        try {
            if (!restaurantId) throw new Error("Restaurant introuvable");
            await menuService.toggleSignatureDish(itemId, isSignature, restaurantId);
            await refresh();
            toast.success(isSignature ? "Plat ajouté aux signatures" : "Plat retiré des signatures");
        } catch (error) {
            logger.error("Error toggling signature dish", { error, itemId, isSignature });
            toast.error("Erreur lors de la mise à jour du statut signature");
        }
    };

    return isLoading || !data ? (
        <MenuLoadingSkeleton count={12} />
    ) : (
        <MenuTab
            menuItems={data.menuItems}
            categories={data.categories}
            onAvailabilityChange={handleAvailability}
            onDeleteMenuItem={handleDeleteMenuItem}
            onToggleSignature={handleToggleSignature}
        />
    );
};

export default MenuPage;
