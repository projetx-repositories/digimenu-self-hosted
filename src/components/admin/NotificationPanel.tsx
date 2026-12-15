import React from "react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Clock, ListChecks, ShoppingBag } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AdminNotification } from "@/types/notification";

interface NotificationPanelProps {
  notifications: AdminNotification[];
  unreadCount: number;
  onMarkAsRead: (notificationId: string) => void;
  onMarkAllAsRead: () => void;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({ notifications, unreadCount, onMarkAsRead, onMarkAllAsRead }) => {
  const navigate = useNavigate();

  const handleNotificationClick = (notification: AdminNotification) => {
    if (!notification.isRead) onMarkAsRead(notification.id);
    if (notification.actionUrl) navigate(notification.actionUrl);
  };

  const getNotificationIcon = (type: AdminNotification["type"]) => {
    if (type === "new_order") return ShoppingBag;
    if (type === "order_status_change") return ListChecks;
    return Bell;
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9 text-muted-foreground" aria-label={`Notifications${unreadCount ? `, ${unreadCount} non lue${unreadCount > 1 ? "s" : ""}` : ""}`}>
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium tabular-nums text-primary-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-80 max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg border-[#E8E6E0] p-0 shadow-[0_12px_32px_rgb(41_37_32_/_0.10)]" align="end">
        <div className="flex items-center justify-between border-b border-[#E8E6E0] px-4 py-3">
          <h3 className="text-sm font-medium text-slate-950">Notifications</h3>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" onClick={onMarkAllAsRead} className="h-8 px-2 text-xs text-primary hover:bg-primary/10 hover:text-primary">
              <CheckCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Tout lire
            </Button>
          )}
        </div>

        <ScrollArea className="h-80">
          {notifications.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-slate-500">Aucune notification</div>
          ) : (
            <div className="divide-y divide-[#E8E6E0]">
              {notifications.map((notification) => {
                const Icon = getNotificationIcon(notification.type);
                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => handleNotificationClick(notification)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none ${!notification.isRead ? "bg-primary/5" : ""}`}
                  >
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${!notification.isRead ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">{notification.title}</span>
                        {!notification.isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="Non lue" />}
                      </span>
                      {notification.tableNumber && <span className="mt-1 inline-block text-xs font-medium text-slate-600">Table {notification.tableNumber}</span>}
                      <span className="mt-1 block line-clamp-2 text-xs leading-5 text-slate-600">{notification.description}</span>
                      <span className="mt-2 flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatDistanceToNow(notification.timestamp, { addSuffix: true, locale: fr })}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationPanel;
