import { supabase } from "@/integrations/supabase/client";
import { Order } from "@/types/order";
import { OrderFromDb } from "@/types/orderDb";
import { mapOrderFromDb } from "@/utils/orderMapping";
import { logger } from "@/utils/logger";

export async function getOrders(): Promise<Order[]> {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        id,
        customer_name,
        customer_phone,
        address,
        notes,
        client_id,
        total,
        status,
        delivery_method,
        table_number,
        dine_in_approval_status,
        created_at,
        order_items (
          id,
          menu_item_id,
          menu_item_name,
          price,
          quantity,
          selected_variants
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      logger.error("Erreur lors de la récupération des commandes", { error });
      throw error;
    }

    logger.info("Commandes récupérées", { count: data?.length ?? 0 });
    
    return (data as OrderFromDb[] | null)?.map(mapOrderFromDb) ?? [];
  } catch (error) {
    logger.error("Exception lors de la récupération des commandes", { error });
    throw error;
  }
}

export async function getOrderById(orderId: string): Promise<Order | null> {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        id,
        customer_name,
        customer_phone,
        address,
        notes,
        client_id,
        total,
        status,
        delivery_method,
        table_number,
        dine_in_approval_status,
        created_at,
        order_items (
          id,
          menu_item_id,
          menu_item_name,
          price,
          quantity,
          selected_variants
        )
      `)
      .eq('id', orderId)
      .maybeSingle();

    if (error) {
      logger.error("Erreur lors de la récupération de la commande", { error, orderId });
      throw error;
    }

    return data ? mapOrderFromDb(data as OrderFromDb) : null;
  } catch (error) {
    logger.error("Exception lors de la récupération de la commande", { error, orderId });
    throw error;
  }
}

export async function getOrdersByClientId(clientId: string, orderIds: string[]): Promise<Order[]> {
  if (!clientId || orderIds.length === 0) return [];

  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        id,
        customer_name,
        customer_phone,
        address,
        notes,
        client_id,
        total,
        status,
        delivery_method,
        table_number,
        dine_in_approval_status,
        created_at,
        order_items (
          id,
          menu_item_id,
          menu_item_name,
          price,
          quantity,
          selected_variants
        )
      `)
      .eq('client_id', clientId)
      .in('id', orderIds)
      .order('created_at', { ascending: false });

    if (error) {
      logger.error("Erreur lors de la récupération des commandes par client", { error, clientId });
      throw error;
    }

    return (data as OrderFromDb[] | null)?.map(mapOrderFromDb) ?? [];
  } catch (error) {
    logger.error("Exception lors de la récupération des commandes par client", { error, clientId });
    throw error;
  }
}
