
import { useState, useEffect, useCallback } from 'react';
import { AdminNotification } from '@/types/notification';
import { loadNotificationsFromStorage } from './useNotificationStorage';
import { logger } from '@/utils/logger';

const MAX_NOTIFICATIONS = 50;

export function useNotificationState() {
  const [notifications, setNotifications] = useState<AdminNotification[]>(() => loadNotificationsFromStorage());
  const [unreadCount, setUnreadCount] = useState(0);

  // Calculer le nombre de notifications non lues
  useEffect(() => {
    const unread = notifications.filter(n => !n.isRead).length;
    setUnreadCount(unread);
    logger.debug('Unread notifications count updated', { unread });
  }, [notifications]);

  // Ajouter une notification
  const addNotification = useCallback((newNotification: AdminNotification) => {
    setNotifications(prev => {
      // Vérifier si cette notification existe déjà (par ID)
      const exists = prev.some(n => n.id === newNotification.id);
      if (exists) {
        logger.warn('Notification already exists', { id: newNotification.id });
        return prev;
      }

      const updated = [newNotification, ...prev].slice(0, MAX_NOTIFICATIONS);
      logger.info('Notification added', { total: updated.length });
      return updated;
    });
  }, []);

  // Marquer une notification comme lue
  const markAsRead = useCallback((notificationId: string) => {
    logger.debug('Marking notification as read', { id: notificationId });
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === notificationId
          ? { ...notification, isRead: true }
          : notification
      )
    );
  }, []);

  // Marquer toutes les notifications comme lues
  const markAllAsRead = useCallback(() => {
    logger.debug('Marking all notifications as read');
    setNotifications(prev =>
      prev.map(notification => ({ ...notification, isRead: true }))
    );
  }, []);

  return {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead
  };
}
