import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const membershipClient = supabase as unknown as SupabaseClient;

export type JoinRequestStatus = "pending" | "approved" | "rejected" | "cancelled" | "expired";

export interface JoinRequestResult {
  status: JoinRequestStatus;
  request_id?: string;
  session_id?: string;
  expires_at?: string;
}

export interface HostJoinRequest {
  request_id: string;
  session_id: string;
  table_id: string;
  table_number: string;
  customer_name: string;
  phone_suffix: string;
  requested_at: string;
  expires_at: string;
}

export async function requestTableSessionMembership(
  tableId: string,
  customerName: string,
  phone: string,
): Promise<JoinRequestResult> {
  const { data, error } = await membershipClient.rpc("request_table_session_membership", {
    p_table_id: tableId,
    p_customer_name: customerName,
    p_phone_suffix: phone.replace(/\D/g, "").slice(-4),
  });
  if (error) throw error;
  return data as JoinRequestResult;
}

export async function getTableSessionJoinRequest(requestId: string): Promise<JoinRequestResult> {
  const { data, error } = await membershipClient.rpc("get_table_session_join_request", {
    p_request_id: requestId,
  });
  if (error) throw error;
  return data as JoinRequestResult;
}

export async function cancelTableSessionJoinRequest(requestId: string): Promise<void> {
  const { error } = await membershipClient.rpc("cancel_table_session_join_request", {
    p_request_id: requestId,
  });
  if (error) throw error;
}

export async function listTableSessionJoinRequests(restaurantId: string): Promise<HostJoinRequest[]> {
  const { data, error } = await membershipClient.rpc("list_table_session_join_requests", {
    p_restaurant_id: restaurantId,
  });
  if (error) throw error;
  return (data ?? []) as HostJoinRequest[];
}

export async function decideTableSessionJoinRequest(requestId: string, approve: boolean): Promise<void> {
  const { error } = await membershipClient.rpc("decide_table_session_join_request", {
    p_request_id: requestId,
    p_approve: approve,
  });
  if (error) throw error;
}
