
import { Order, OrderStatus } from "@/types/order";
import { logger } from "@/utils/logger";

const CLIENT_ORDERS_STORAGE_KEY = 'sapidite_orders';

// Filtre les commandes actives (non terminées)
export const filterActiveOrders = (orders: Order[]): Order[] => {
  return orders.filter(
    (order) => !["completed", "cancelled"].includes(order.status)
  );
};

// Filtre les commandes terminées
export const filterCompletedOrders = (orders: Order[]): Order[] => {
  return orders.filter(
    (order) => ["completed", "cancelled"].includes(order.status)
  );
};

// Fonction pour obtenir les commandes de localStorage
export const getOrdersFromLocalStorage = (): Order[] => {
  try {
    const storedOrders = localStorage.getItem(CLIENT_ORDERS_STORAGE_KEY);
    if (storedOrders) {
      const parsed = JSON.parse(storedOrders) as unknown;
      return Array.isArray(parsed) ? parsed as Order[] : [];
    }
  } catch (error) {
    logger.error("Erreur lors de la récupération des commandes", { error });
  }
  return [];
};

// Conserve sur cet appareil l'historique visible par le client. La base de
// données reste la source de vérité du restaurant.
export const saveOrderToLocalStorage = (order: Order): void => {
  try {
    const existingOrders = getOrdersFromLocalStorage();
    const withoutDuplicate = existingOrders.filter(existing => existing.id !== order.id);
    const nextOrders = [order, ...withoutDuplicate].slice(0, 50);
    localStorage.setItem(CLIENT_ORDERS_STORAGE_KEY, JSON.stringify(nextOrders));
  } catch (error) {
    logger.error("Erreur lors de l'enregistrement local de la commande", {
      error,
      orderId: order.id,
    });
  }
};

// Fonction pour mettre à jour une commande dans localStorage
export const updateOrderInLocalStorage = (orderId: string, newStatus: OrderStatus) => {
  try {
    const storedOrders = localStorage.getItem(CLIENT_ORDERS_STORAGE_KEY);
    if (storedOrders) {
      const parsedOrders = JSON.parse(storedOrders) as Order[];
      const updatedOrders = parsedOrders.map(order => 
        order.id === orderId ? { ...order, status: newStatus } : order
      );
      localStorage.setItem(CLIENT_ORDERS_STORAGE_KEY, JSON.stringify(updatedOrders));
    }
  } catch (error) {
    logger.error("Erreur lors de la mise à jour de la commande", { error, orderId, newStatus });
  }
};
