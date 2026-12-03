
import React, { useEffect, useCallback, useRef } from 'react';
import { toast } from '@/hooks/use-toast';
import { useUnifiedAdminNotifications } from '@/hooks/useUnifiedAdminNotifications';
import NotificationPanel from './NotificationPanel';
import { logger } from '@/utils/logger';
import type { Order } from '@/types/order';

interface AdminNotificationSystemProps {
  onNewOrder?: () => void;
}

function buildOrderToastDescription(order: Order): string {
  const orderIdShort = order.id.slice(-8);
  const amount = order.total.toLocaleString();
  const tableDetails =
    order.delivery_method === "dine_in" && order.table_number
      ? ` (Table ${order.table_number})`
      : "";

  return `Commande #${orderIdShort}${tableDetails} de ${order.customerName} - ${amount} FCFA`;
}

const AdminNotificationSystem: React.FC<AdminNotificationSystemProps> = ({ 
  onNewOrder 
}) => {
  const {
    notifications,
    unreadCount,
    latestOrder,
    markAsRead,
    markAllAsRead,
    isAdminRoute
  } = useUnifiedAdminNotifications();
  
  // Référence pour éviter les toasts répétés pour la même commande
  const lastToastOrderId = useRef<string | null>(null);
  
  // Mémoriser le callback pour éviter les re-créations
  const handleNewOrderCallback = useCallback(() => {
    if (onNewOrder) {
      try {
        onNewOrder();
      } catch (error) {
        logger.error('Error in onNewOrder callback', { error });
      }
    }
  }, [onNewOrder]);

  // Afficher toast pour chaque nouvelle commande (une seule fois par commande)
  useEffect(() => {
    logger.debug('AdminNotificationSystem effect triggered', {
      latestOrder: latestOrder?.id?.slice(-8),
      lastToastOrderId: lastToastOrderId.current?.slice(-8),
      isAdminRoute
    });

    if (latestOrder && isAdminRoute) {
      // Éviter les toasts répétés pour la même commande
      if (lastToastOrderId.current === latestOrder.id) {
        logger.debug('Toast already shown for order', { orderId: latestOrder.id.slice(-8) });
        return;
      }

      const toastDescription = buildOrderToastDescription(latestOrder);
      
      logger.info('Showing toast for new order', { orderIdShort: latestOrder.id.slice(-8) });
      
      toast({
        title: "Nouvelle commande",
        description: toastDescription,
        duration: 8000,
      });

      // Marquer cette commande comme ayant eu un toast
      lastToastOrderId.current = latestOrder.id;

      // Callback pour actualiser les données (une seule fois)
      handleNewOrderCallback();
    }
  }, [latestOrder, isAdminRoute, handleNewOrderCallback]);

  // Ne pas afficher si pas sur route admin
  if (!isAdminRoute) {
    logger.debug('Not on admin route, not rendering AdminNotificationSystem');
    return null;
  }

  logger.debug('AdminNotificationSystem rendering', {
    notificationsCount: notifications.length,
    unreadCount,
    isAdminRoute
  });

  return (
    <NotificationPanel
      notifications={notifications}
      unreadCount={unreadCount}
      onMarkAsRead={markAsRead}
      onMarkAllAsRead={markAllAsRead}
    />
  );
};

export default AdminNotificationSystem;
