import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  getAdminRealtimeConnectionState,
  isRestaurantOrderEvent,
  type AdminRealtimeConnectionState,
} from "@/features/admin-realtime";
import { supabase } from "@/integrations/supabase/client";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";

export interface AdminOrderEvent {
  id: string;
  eventType: "INSERT" | "UPDATE";
  order: Record<string, unknown>;
  occurredAt: number;
}

interface AdminRealtimeContextValue {
  connectionState: AdminRealtimeConnectionState;
  lastOrderEvent: AdminOrderEvent | null;
}

const AdminRealtimeContext = createContext<AdminRealtimeContextValue | undefined>(undefined);

export function AdminRealtimeProvider({ children }: { children: React.ReactNode }) {
  const { restaurantId } = useAuth();
  const queryClient = useQueryClient();
  const [connectionState, setConnectionState] = useState<AdminRealtimeConnectionState>("connecting");
  const [lastOrderEvent, setLastOrderEvent] = useState<AdminOrderEvent | null>(null);

  useEffect(() => {
    if (!restaurantId) {
      setConnectionState("connecting");
      setLastOrderEvent(null);
      return;
    }

    setConnectionState("connecting");
    let channel: RealtimeChannel | null = null;

    const handleOrderEvent = (payload: { eventType: "INSERT" | "UPDATE"; new: Record<string, unknown> }) => {
      if (!isRestaurantOrderEvent(payload.new, restaurantId)) return;

      const orderId = typeof payload.new.id === "string" ? payload.new.id : null;
      if (!orderId) return;

      setLastOrderEvent({
        id: orderId,
        eventType: payload.eventType,
        order: payload.new,
        occurredAt: Date.now(),
      });
      const sessionId = payload.new.table_session_id;
      if (typeof sessionId === "string") {
        void queryClient.invalidateQueries({ queryKey: ["admin", "table-session-bills", restaurantId] });
        void queryClient.invalidateQueries({ queryKey: ["admin", "table-session-orders", sessionId] });
      }
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.orders }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
      ]);
    };

    channel = supabase
      .channel(`restaurant-orders:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        handleOrderEvent,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        handleOrderEvent,
      )
      .subscribe((status) => {
        const nextState = getAdminRealtimeConnectionState(status);
        setConnectionState(nextState);
        if (nextState === "degraded") {
          logger.warn("Admin Realtime channel is unavailable", { status, restaurantId });
        }
      });

    return () => {
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [queryClient, restaurantId]);

  const value = useMemo(
    () => ({ connectionState, lastOrderEvent }),
    [connectionState, lastOrderEvent],
  );

  return <AdminRealtimeContext.Provider value={value}>{children}</AdminRealtimeContext.Provider>;
}

export function useAdminRealtime() {
  const context = useContext(AdminRealtimeContext);
  if (!context) {
    throw new Error("useAdminRealtime doit etre utilise dans AdminRealtimeProvider");
  }
  return context;
}
