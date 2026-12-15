import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// The generated database types will include these records after the migration is applied.
const sessionClient = supabase as unknown as SupabaseClient;

export interface TableSessionBill {
  session_id: string;
  restaurant_id: string;
  table_id: string;
  status: "open" | "expired" | "paid";
  opened_at: string;
  expires_at: string;
  paid_at: string | null;
  order_count: number;
  pending_count: number;
  unfinished_count: number;
  total: number;
}

export interface TableSessionOrder {
  id: string;
  customer_name: string;
  total: number;
  status: string;
  created_at: string;
}

export async function getTableSessionBills(restaurantId: string): Promise<TableSessionBill[]> {
  const now = new Date().toISOString();
  const columns = "session_id, restaurant_id, table_id, status, opened_at, expires_at, paid_at, order_count, total";
  const [activeResult, expiredResult] = await Promise.all([
    sessionClient.from("table_session_bills").select(columns)
      .eq("restaurant_id", restaurantId).eq("status", "open").gt("expires_at", now)
      .order("opened_at", { ascending: false }).limit(100),
    sessionClient.from("table_session_bills").select(columns)
      .eq("restaurant_id", restaurantId).neq("status", "paid")
      .or(`status.eq.expired,expires_at.lte.${now}`)
      .order("opened_at", { ascending: false }).limit(100),
  ]);
  if (activeResult.error) throw activeResult.error;
  if (expiredResult.error) throw expiredResult.error;
  const data = [...(activeResult.data ?? []), ...(expiredResult.data ?? [])];
  if (!data.length) return [];

  const pendingCounts = new Map<string, number>();
  const unfinishedCounts = new Map<string, number>();
  const { data: sessionOrders, error: ordersError } = await sessionClient
    .from("orders")
    .select("table_session_id, status, dine_in_approval_status")
    .in("table_session_id", data.map((session) => session.session_id));
  if (ordersError) throw ordersError;
  for (const order of sessionOrders ?? []) {
    const sessionId = order.table_session_id as string | null;
    if (!sessionId) continue;
    if (order.dine_in_approval_status === "pending") {
      pendingCounts.set(sessionId, (pendingCounts.get(sessionId) ?? 0) + 1);
    }
    if (order.status !== "completed" && order.status !== "cancelled") {
      unfinishedCounts.set(sessionId, (unfinishedCounts.get(sessionId) ?? 0) + 1);
    }
  }
  return data.map((session) => ({
    ...session,
    pending_count: pendingCounts.get(session.session_id) ?? 0,
    unfinished_count: unfinishedCounts.get(session.session_id) ?? 0,
  })) as TableSessionBill[];
}

export async function getTableSessionOrders(sessionId: string): Promise<TableSessionOrder[]> {
  const { data, error } = await sessionClient
    .from("orders")
    .select("id, customer_name, total, status, created_at")
    .eq("table_session_id", sessionId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as TableSessionOrder[];
}

export async function settleTableSession(sessionId: string): Promise<void> {
  const { error } = await sessionClient.rpc("settle_table_session", {
    p_session_id: sessionId,
  });
  if (error?.message.includes("Terminez ou annulez toutes les commandes")) {
    throw new Error("Terminez ou annulez les commandes avant de clôturer la session.");
  }
  if (error) throw error;
}

export async function closeEmptyTableSession(sessionId: string): Promise<void> {
  const { error } = await sessionClient.rpc("close_empty_table_session", {
    p_session_id: sessionId,
  });

  if (error?.message.includes("Cette session contient des commandes")) {
    throw new Error("Cette session contient des commandes. Encaissez l’addition ou annulez-les d’abord.");
  }
  if (error?.message.includes("Cette session est déjà terminée")) {
    throw new Error("Cette session est déjà terminée.");
  }
  if (error) throw error;
}
