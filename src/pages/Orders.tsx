
import OrdersTab from "@/components/admin/OrdersTab";
import TableSessionsPanel from "@/components/admin/TableSessionsPanel";
import * as tableService from "@/services/tableService";
import { OrderStatus } from "@/types/order";
import { toast } from "sonner";
import * as orderService from '@/services/orderService';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { logger } from '@/utils/logger';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from "@/contexts/AuthContext";

const OrdersPage = () => {
    const { isAdmin, restaurantId } = useAuth();
    const { data: tables = [] } = useQuery({
        queryKey: [...queryKeys.admin.tables, restaurantId],
        queryFn: () => tableService.getTablesForRestaurant(restaurantId!),
        enabled: isAdmin && Boolean(restaurantId),
    });
    const [searchParams] = useSearchParams();
    const highlightOrderId = searchParams.get('highlight');
    const queryClient = useQueryClient();
    const inFlightOrderIds = useRef(new Set<string>());
    const [pendingOrderIds, setPendingOrderIds] = useState<ReadonlySet<string>>(new Set());
    
    const { data: orders, isLoading } = useQuery({
        queryKey: queryKeys.admin.orders,
        queryFn: () => orderService.getOrders(),
        enabled: isAdmin,
    });

    const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
        if (inFlightOrderIds.current.has(orderId)) return;
        inFlightOrderIds.current.add(orderId);
        setPendingOrderIds(new Set(inFlightOrderIds.current));
        try {
            logger.info("User initiated order status update", { orderId, status });
            
            await orderService.updateOrderStatus(orderId, status);
            
            logger.info("Order status update successful", { orderId, status });
            toast.success("Statut de la commande mis à jour");
            
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: queryKeys.admin.orders }),
                queryClient.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
                queryClient.invalidateQueries({ queryKey: queryKeys.client.orders }),
                queryClient.invalidateQueries({ queryKey: queryKeys.client.orderByIdRoot }),
                queryClient.invalidateQueries({ queryKey: ["admin", "table-session-bills"] }),
                queryClient.invalidateQueries({ queryKey: ["admin", "table-session-orders"] }),
            ]);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Erreur inconnue";
            
            logger.error("Order status update failed in UI", { 
                error: errorMessage,
                orderId, 
                status 
            });
            
            // Messages d'erreur plus spécifiques pour l'utilisateur
            if (errorMessage.includes("connexion")) {
                toast.error("Erreur de connexion - Vérifiez votre configuration Supabase");
            } else if (errorMessage.includes("introuvable")) {
                toast.error("Commande introuvable");
            } else if (errorMessage.includes("autorisé")) {
                toast.error("Accès non autorisé");
            } else {
                toast.error(`Erreur: ${errorMessage}`);
            }
        } finally {
            inFlightOrderIds.current.delete(orderId);
            setPendingOrderIds(new Set(inFlightOrderIds.current));
        }
    };

    // Effet pour mettre en évidence une commande spécifique si demandé
    useEffect(() => {
        if (highlightOrderId && orders) {
            const orderElement = document.getElementById(`order-${highlightOrderId}`);
            if (orderElement) {
                orderElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                orderElement.classList.add('ring-2', 'ring-blue-500', 'ring-opacity-50');
                
                // Retirer l'effet après 3 secondes
                setTimeout(() => {
                    orderElement.classList.remove('ring-2', 'ring-blue-500', 'ring-opacity-50');
                }, 3000);
            }
        }
    }, [highlightOrderId, orders]);

    return (
        <OrdersTab
            sessionsPanel={isAdmin && restaurantId && <TableSessionsPanel key={restaurantId} restaurantId={restaurantId} tables={tables} />}
            orders={orders || []}
            isLoading={isLoading}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            pendingOrderIds={pendingOrderIds}
        />
    );
};

export default OrdersPage;
