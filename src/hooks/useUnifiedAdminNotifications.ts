
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useNotificationStorage } from './notifications/useNotificationStorage';
import { useNotificationState } from './notifications/useNotificationState';
import { useOrderProcessor } from './notifications/useOrderProcessor';
import { useAdminRealtime } from '@/contexts/AdminRealtimeContext';
import { logger } from '@/utils/logger';

export function useUnifiedAdminNotifications() {
  const location = useLocation();
  const isAdminRoute = location.pathname.includes('/admin');
  const { lastOrderEvent } = useAdminRealtime();
  
  const {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead
  } = useNotificationState();

  // Sauvegarder automatiquement les notifications
  useNotificationStorage(notifications);

  const {
    latestOrder,
    processNewOrder,
    addNotification: addManualNotification,
    playNotificationSound
  } = useOrderProcessor(isAdminRoute, addNotification);

  useEffect(() => {
    if (isAdminRoute && lastOrderEvent?.eventType === 'INSERT') {
      processNewOrder(lastOrderEvent.order);
    }
  }, [isAdminRoute, lastOrderEvent, processNewOrder]);

  logger.debug('UnifiedAdminNotifications state', {
    isAdminRoute,
    notificationsCount: notifications.length,
    unreadCount,
    latestOrderId: latestOrder?.id?.slice(-8)
  });

  return {
    notifications,
    unreadCount,
    latestOrder,
    markAsRead,
    markAllAsRead,
    addNotification: addManualNotification,
    isAdminRoute,
    playNotificationSound
  };
}
