export type AdminRealtimeConnectionState = "connecting" | "live" | "degraded";

export function isRestaurantOrderEvent(
  event: { restaurant_id?: unknown },
  restaurantId: string,
) {
  return event.restaurant_id === restaurantId;
}

export function getAdminRealtimeConnectionState(status: string): AdminRealtimeConnectionState {
  if (status === "SUBSCRIBED") return "live";
  if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
    return "degraded";
  }
  return "connecting";
}
