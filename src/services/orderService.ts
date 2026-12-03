import { orderCacheUtils } from "@/utils/orderCache";

/**
 * Order Service - Point d'entrée principal.
 *
 * Création: createOrder()
 * Lecture: getOrders(), getOrderById(), getOrdersByClientId()
 * Mise à jour: updateOrderStatus()
 */
export { createOrder } from "./orderCreationService";
export { 
  getOrders, 
  getOrderById, 
  getOrdersByClientId,
} from "./orderRetrievalService";
export { updateOrderStatus } from "./orderStatusService";
export { mapOrderFromDb } from "@/utils/orderMapping";
export { orderCacheUtils } from "@/utils/orderCache";

// For backward compatibility, also export the invalidate function directly
export const invalidateOrdersCache = () => {
  orderCacheUtils.invalidateOrdersCache();
};
