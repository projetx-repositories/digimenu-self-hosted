import { useState, useCallback } from "react";
import { Order } from "@/types/order";
import { authService } from "@/services/authService";
import { getOrdersByClientId } from "@/services/orderRetrievalService";
import { logger } from "@/utils/logger";
import { getOrdersFromLocalStorage, saveOrderToLocalStorage } from "@/utils/orderUtils";

export const useSecureOrderTracking = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [clientId, setClientId] = useState<string>("");

  const initializeClientId = useCallback(async () => {
    try {
      const id = await authService.ensureAnonymousSession();
      setClientId(id);
      return id;
    } catch (error) {
      logger.error("Erreur initialisation client ID", { error });
      return "";
    }
  }, []);

  const loadClientOrders = useCallback(async (currentClientId: string) => {
    if (!currentClientId) return;

    setIsLoadingOrders(true);
    try {
      const localOrders = getOrdersFromLocalStorage()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      try {
        const serverOrders = await getOrdersByClientId(currentClientId, localOrders.map((order) => order.id));
        const serverOrderIds = new Set(serverOrders.map((order) => order.id));
        const mergedOrders = [
          ...serverOrders,
          ...localOrders.filter((order) => !serverOrderIds.has(order.id)),
        ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        serverOrders.forEach(saveOrderToLocalStorage);
        logger.info("Historique des commandes actualisé", {
          localCount: localOrders.length,
          serverCount: serverOrders.length,
        });
        setOrders(mergedOrders);
      } catch (error) {
        logger.error("Erreur d’actualisation des commandes depuis le serveur", { error, clientId: currentClientId });
        setOrders(localOrders);
      }
    } catch (error) {
      logger.error("Erreur chargement historique local des commandes", { error });
      setOrders([]);
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  return {
    orders,
    setOrders,
    isLoadingOrders,
    clientId,
    initializeClientId,
    loadClientOrders,
  };
};
