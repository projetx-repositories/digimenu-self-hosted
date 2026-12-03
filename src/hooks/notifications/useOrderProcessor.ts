
import { useState, useCallback, useRef } from 'react';
import { Order } from '@/types/order';
import { AdminNotification } from '@/types/notification';
import { validateOrderData, processOrderData } from '@/utils/orderNotificationUtils';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { logger } from '@/utils/logger';

function extractOrderId(value: unknown): string | undefined {
  if (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof (value as { id: unknown }).id === "string"
  ) {
    return (value as { id: string }).id;
  }
  return undefined;
}

function buildNotificationDescription(order: Order): string {
  const orderIdShort = order.id.slice(-8);
  const amount = order.total.toLocaleString();
  const tableDetails =
    order.delivery_method === "dine_in" && order.table_number
      ? ` (Table ${order.table_number})`
      : "";

  return `Commande #${orderIdShort}${tableDetails} de ${order.customerName} - ${amount} FCFA`;
}

export function useOrderProcessor(
  isAdminRoute: boolean,
  addNotification: (notification: AdminNotification) => void
) {
  const [latestOrder, setLatestOrder] = useState<Order | null>(null);
  
  // Refs pour éviter les traitements multiples
  const lastProcessedOrderId = useRef<string | null>(null);
  const processingRef = useRef<boolean>(false);
  
  const { playNotificationSound } = useNotificationSound(isAdminRoute);

  // Fonction pour traiter une nouvelle commande
  const processNewOrder = useCallback((orderData: unknown) => {
    const incomingOrderId = extractOrderId(orderData);
    logger.debug('Processing new order', { orderId: incomingOrderId });
    
    if (processingRef.current) {
      logger.warn('Processing in progress, ignored');
      return;
    }

    // Éviter de traiter la même commande plusieurs fois
    if (lastProcessedOrderId.current === incomingOrderId) {
      logger.warn('Order already processed', { orderId: incomingOrderId });
      return;
    }
    
    processingRef.current = true;
    
    try {
      if (!validateOrderData(orderData)) {
        logger.error('Invalid order data');
        return;
      }

      const newOrder = processOrderData(orderData);
      if (!newOrder) {
        logger.error('Failed to process order');
        return;
      }
      
      lastProcessedOrderId.current = newOrder.id;
      
      logger.info('New order processed', { orderId: newOrder.id });
      setLatestOrder(newOrder);
      
      // Ajouter à l'historique des notifications
      const newNotification: AdminNotification = {
        id: newOrder.id,
        type: 'new_order',
        title: 'Nouvelle commande !',
        description: buildNotificationDescription(newOrder),
        timestamp: new Date(),
        isRead: false,
        tableNumber: newOrder.delivery_method === "dine_in" ? newOrder.table_number : undefined,
        actionUrl: `/admin/orders?highlight=${newOrder.id}`,
        relatedId: newOrder.id
      };

      addNotification(newNotification);
      playNotificationSound();
    } finally {
      setTimeout(() => {
        processingRef.current = false;
      }, 500); // Délai plus long pour éviter les re-traitements rapides
    }
  }, [addNotification, playNotificationSound]);

  // Ajouter une notification manuellement (pour tests)
  const addManualNotification = useCallback((order: Order) => {
    logger.debug('Adding manual notification', { orderId: order.id });
    processNewOrder(order);
  }, [processNewOrder]);

  return {
    latestOrder,
    processNewOrder,
    addNotification: addManualNotification,
    playNotificationSound
  };
}
