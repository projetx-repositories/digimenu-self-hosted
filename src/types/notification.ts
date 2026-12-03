
export interface AdminNotification {
  id: string;
  type: 'new_order' | 'order_status_change';
  title: string;
  description: string;
  timestamp: Date;
  isRead: boolean;
  tableNumber?: string;
  actionUrl?: string;
  relatedId?: string;
}

export interface NotificationState {
  notifications: AdminNotification[];
  unreadCount: number;
}
