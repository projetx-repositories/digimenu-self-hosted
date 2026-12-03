
import { useEffect } from 'react';
import { AdminNotification } from '@/types/notification';
import { logger } from '@/utils/logger';

const STORAGE_KEY = "sapidite.admin.notifications";

export function loadNotificationsFromStorage(): AdminNotification[] {
  try {
    const str = localStorage.getItem(STORAGE_KEY);
    if (!str) return [];
    const arr = JSON.parse(str) as AdminNotification[];
    return arr.map(n => ({ ...n, timestamp: new Date(n.timestamp) }));
  } catch (e) {
    logger.error('Error loading notifications from localStorage', { error: e });
    return [];
  }
}

export function saveNotificationsToStorage(notifications: AdminNotification[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
  } catch (e) {
    logger.error('Error saving notifications to localStorage', { error: e });
  }
}

export function useNotificationStorage(notifications: AdminNotification[]) {
  // Sauvegarder les notifications à chaque modification
  useEffect(() => {
    saveNotificationsToStorage(notifications);
    logger.debug('Notifications saved to storage', { count: notifications.length });
  }, [notifications]);
}
