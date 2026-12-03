
import { toast } from "@/components/ui/sonner";
import * as orderService from "@/services/orderService";
import { OrderStatus } from "@/types/order";

export function useOrderHandlers(refreshOrders: () => Promise<void>) {
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await orderService.updateOrderStatus(orderId, status);
      toast.success("Statut de la commande mis à jour");
      refreshOrders();
    } catch (error) {
      toast.error("Erreur lors de la mise à jour du statut");
    }
  };

  return {
    handleUpdateOrderStatus
  };
}
