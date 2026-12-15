import { supabase } from "@/integrations/supabase/client";
import type { DineInSessionAuthorization } from "./dineInAccessService";

export type AreaPoint = [longitude: number, latitude: number];

export class OutsideDineInAreaError extends Error {
  constructor(accuracy: number) {
    super(`GPS hors zone (à ${Math.ceil(accuracy)} m près). Réessayez depuis votre table.`);
  }
}

export async function getDineInArea(restaurantId: string): Promise<AreaPoint[] | null> {
  const { data, error } = await supabase.rpc("get_dine_in_geofence", {
    p_restaurant_id: restaurantId,
  });
  if (error) throw new Error(error.message);
  if (data === null) return null;
  if (!Array.isArray(data) || !data.every((point) =>
    Array.isArray(point) && point.length === 2 && point.every((value) => typeof value === "number")
  )) throw new Error("Périmètre enregistré invalide");
  return data as AreaPoint[];
}

export async function saveDineInArea(restaurantId: string, points: AreaPoint[]): Promise<void> {
  const { error } = await supabase.rpc("save_dine_in_geofence", {
    p_restaurant_id: restaurantId,
    p_points: points,
  });
  if (error) throw new Error(error.message);
}

function parseAuthorization(data: unknown): DineInSessionAuthorization | null {
  if (data === null) return null;
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Réponse de position invalide");
  const record = data as Record<string, unknown>;
  if (typeof record.session_id !== "string" || typeof record.expires_at !== "string") {
    throw new Error("Réponse de position incomplète");
  }
  return { sessionId: record.session_id, expiresAt: record.expires_at };
}

export async function getLocationAuthorization(tableId: string): Promise<DineInSessionAuthorization | null> {
  const { data, error } = await supabase.rpc("get_table_session_location_authorization", {
    p_table_id: tableId,
  });
  if (error) throw new Error(error.message);
  return parseAuthorization(data);
}

export async function authorizeByLocation(tableId: string, position: GeolocationPosition): Promise<DineInSessionAuthorization> {
  const { data, error } = await supabase.rpc("authorize_table_session_by_location", {
    p_table_id: tableId,
    p_latitude: position.coords.latitude,
    p_longitude: position.coords.longitude,
    p_accuracy_m: position.coords.accuracy,
    p_measured_at: new Date(position.timestamp).toISOString(),
  });
  if (error?.code === "P0001" && error.message === "Rapprochez-vous du restaurant pour commander sur place") {
    throw new OutsideDineInAreaError(position.coords.accuracy);
  }
  if (error) throw new Error(error.message);
  const authorization = parseAuthorization(data);
  if (!authorization) throw new Error("Position non vérifiée");
  return authorization;
}
