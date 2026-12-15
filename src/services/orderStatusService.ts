
import { supabase } from "@/integrations/supabase/client";
import { OrderStatus } from "@/types/order";
import { orderCacheUtils } from "@/utils/orderCache";
import { logger } from "@/utils/logger";

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  if (!orderId || !status) {
    const error = new Error("ID de commande et statut requis");
    logger.error("Validation failed", { orderId, status });
    throw error;
  }

  // Validation du statut conforme aux nouvelles politiques RLS
  const validStatuses: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'];
  if (!validStatuses.includes(status)) {
    const error = new Error(`Statut invalide: ${status}. Statuts autorisés: ${validStatuses.join(', ')}`);
    logger.error("Invalid status provided", { orderId, status, validStatuses });
    throw error;
  }

  logger.info("Attempting to update order status with unified RLS policies", { orderId, status });

  try {
    // Vérifier la connexion et les permissions Supabase avant la mise à jour
    const { data: testData, error: testError } = await supabase
      .from('orders')
      .select('id, status, customer_name, total, dine_in_approval_status')
      .eq('id', orderId)
      .maybeSingle();

    if (testError) {
      logger.error("Supabase connection test failed", { error: testError, orderId });
      
      // Gestion spécifique des erreurs RLS
      if (testError.code === 'PGRST116') {
        throw new Error("Commande introuvable ou accès non autorisé");
      }
      
      throw new Error(`Erreur de connexion à la base de données: ${testError.message}`);
    }

    if (!testData) {
      logger.error("Order not found or access denied", { orderId });
      throw new Error("Commande introuvable ou accès non autorisé");
    }

    logger.info("Order found, proceeding with status update", { 
      orderId, 
      currentStatus: testData.status,
      newStatus: status,
      orderInfo: {
        customer_name: testData.customer_name,
        total: testData.total
      }
    });

    if (testData.dine_in_approval_status === 'pending' &&
        (status === 'confirmed' || status === 'cancelled')) {
      const { data: reviewedStatus, error: reviewError } = await supabase.rpc(
        'review_dine_in_order',
        { p_order_id: orderId, p_accept: status === 'confirmed' },
      );
      if (reviewError && reviewError.code !== 'PGRST202') {
        throw new Error(reviewError.message);
      }
      if (!reviewError) {
        if (reviewedStatus !== status) {
          throw new Error('La validation de la commande a échoué');
        }
        orderCacheUtils.invalidateOrdersCache();
        return;
      }
    }

    // Mise à jour avec les nouvelles politiques RLS unifiées
    const { data: updatedOrder, error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId)
      .select('id, status')
      .maybeSingle();
    
    if (error) {
      logger.error("Database update failed with unified RLS policies", { 
        error: error.message, 
        code: error.code,
        details: error.details,
        hint: error.hint,
        orderId, 
        status 
      });
      
      // Messages d'erreur plus spécifiques basés sur les nouvelles politiques RLS
      if (error.code === 'PGRST301' || error.code === 'PGRST116') {
        throw new Error("Commande introuvable ou vous n'avez pas les permissions nécessaires pour cette opération");
      } else if (error.code === 'P0001') {
        if (error.message?.includes('Addition déjà encaissée')) {
          throw new Error("Cette addition est encaissée. Vous pouvez terminer la commande, mais pas l’annuler.");
        }

        // Erreur de trigger ou de politique RLS personnalisée
        throw new Error("Validation des données échouée. Vérifiez que toutes les données sont correctes.");
      } else if (error.code?.startsWith('23')) {
        throw new Error("Erreur de contrainte de base de données");
      } else if (error.code?.startsWith('42')) {
        throw new Error("Erreur de syntaxe de requête");
      } else {
        throw new Error(`Erreur lors de la mise à jour du statut: ${error.message}`);
      }
    }

    // An RLS UPDATE can resolve without an error when no row matches its policy.
    // Requesting the changed row makes that case explicit instead of showing a false success.
    if (!updatedOrder || updatedOrder.status !== status) {
      logger.error("Order status update affected no row", { orderId, status });
      throw new Error("Commande introuvable ou accès non autorisé");
    }
    
    logger.info("Order status updated successfully with unified RLS policies", { 
      orderId, 
      status,
      previousStatus: testData.status
    });
    
    // Invalider les caches après une mise à jour réussie
    orderCacheUtils.invalidateOrdersCache();
    
    // Log de succès pour audit
    logger.info("Cache invalidation completed after status update", { orderId, status });
    
  } catch (error) {
    logger.error("Exception during order status update with unified RLS", { 
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      orderId, 
      status 
    });
    throw error;
  }
}
