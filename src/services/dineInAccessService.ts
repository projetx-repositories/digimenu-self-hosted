import { supabase } from "@/integrations/supabase/client";

export interface DineInSessionAuthorization {
  sessionId: string;
  expiresAt: string;
}

export interface RotatingDineInToken {
  token: string;
  expiresAt: string;
}

function parseSessionAuthorization(value: unknown): DineInSessionAuthorization | null {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Réponse de session invalide");
  }
  const record = value as Record<string, unknown>;
  if (typeof record.session_id !== "string" || typeof record.expires_at !== "string") {
    throw new Error("Réponse de session incomplète");
  }
  return { sessionId: record.session_id, expiresAt: record.expires_at };
}

export async function issueRotatingDineInToken(restaurantId: string): Promise<RotatingDineInToken> {
  const { data, error } = await supabase.rpc("issue_rotating_dine_in_token", {
    p_restaurant_id: restaurantId,
  });
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Impossible de générer le QR renouvelé");
  }
  const record = data as Record<string, unknown>;
  if (typeof record.token !== "string" || typeof record.expires_at !== "string") {
    throw new Error("Réponse QR incomplète");
  }
  return { token: record.token, expiresAt: record.expires_at };
}

export async function authorizeTableSession(
  tableId: string,
  token: string,
): Promise<DineInSessionAuthorization> {
  const { data, error } = await supabase.rpc("authorize_table_session", {
    p_table_id: tableId,
    p_token: token.trim().toLowerCase(),
  });
  if (error) throw new Error(error.message);
  const authorization = parseSessionAuthorization(data);
  if (!authorization) throw new Error("Autorisation de table introuvable");
  return authorization;
}

export async function getTableSessionAuthorization(
  tableId: string,
): Promise<DineInSessionAuthorization | null> {
  const { data, error } = await supabase.rpc("get_table_session_authorization", {
    p_table_id: tableId,
  });
  if (error) throw new Error(error.message);
  return parseSessionAuthorization(data);
}
