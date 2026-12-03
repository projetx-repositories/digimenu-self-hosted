
import { Order } from '@/types/order';
import { mapOrderFromDb } from '@/services/orderService';
import { logger } from '@/utils/logger';
import { OrderFromDb } from '@/types/orderDb';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function toOrderFromDb(orderData: UnknownRecord): OrderFromDb | null {
  const {
    id,
    customer_name,
    customer_phone,
    client_id,
    total,
    status,
    delivery_method,
    created_at,
    address,
    notes,
    table_number,
    pickup_time,
  } = orderData;

  if (
    !isString(id) ||
    !isString(customer_name) ||
    !isString(customer_phone) ||
    !isString(client_id) ||
    !isNumber(total) ||
    !isString(status) ||
    !isString(delivery_method) ||
    !isString(created_at)
  ) {
    return null;
  }

  return {
    id,
    customer_name,
    customer_phone,
    client_id,
    total,
    status,
    delivery_method,
    created_at,
    address: isString(address) ? address : null,
    notes: isString(notes) ? notes : null,
    table_number: isString(table_number) ? table_number : null,
    pickup_time: isString(pickup_time) ? pickup_time : null,
    order_items: [],
  };
}

export function validateOrderData(orderData: unknown): orderData is UnknownRecord & { id: string } {
  if (!isRecord(orderData) || !isString(orderData.id)) {
    logger.error("Données de commande invalides", { orderData });
    return false;
  }
  return true;
}

export function processOrderData(orderData: unknown): Order | null {
  try {
    if (!isRecord(orderData)) {
      return null;
    }

    const normalizedOrderData = toOrderFromDb(orderData);
    if (!normalizedOrderData) {
      logger.error("Données de commande inexploitables pour mapping", { orderData });
      return null;
    }
    
    const newOrder = mapOrderFromDb(normalizedOrderData);
    
    // Validate essential data
    if (!newOrder.customerName || !newOrder.total) {
      logger.error("Données de commande incomplètes", { newOrder });
      return null;
    }
    
    return newOrder;
  } catch (error) {
    logger.error("Erreur lors du traitement de la nouvelle commande", { error });
    return null;
  }
}
