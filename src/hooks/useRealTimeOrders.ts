
import { useEffect, useState, useCallback, useRef } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Order } from '@/types/order';
import { mapOrderFromDb } from '@/services/orderService';
import { logger } from '@/utils/logger';
import { updateOrderInLocalStorage } from '@/utils/orderUtils';

interface UseRealTimeOrdersProps {
  orders: Order[];
  onOrdersUpdate: (orders: Order[]) => void;
  clientId?: string | null;
}

export function useRealTimeOrders({ orders, onOrdersUpdate, clientId }: UseRealTimeOrdersProps) {
  const [isListening, setIsListening] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const mountedRef = useRef(true);
  const ordersRef = useRef(orders);
  const onOrdersUpdateRef = useRef(onOrdersUpdate);

  ordersRef.current = orders;
  onOrdersUpdateRef.current = onOrdersUpdate;

  const updateOrderInList = useCallback((updatedOrder: Order) => {
    if (!mountedRef.current) return;

    updateOrderInLocalStorage(updatedOrder.id, updatedOrder.status);
    
    const updatedOrders = ordersRef.current.map(order =>
      order.id === updatedOrder.id ? updatedOrder : order
    );
    ordersRef.current = updatedOrders;
    onOrdersUpdateRef.current(updatedOrders);
  }, []);

  const addOrderToList = useCallback((newOrder: Order) => {
    if (!mountedRef.current) return;
    
    if (clientId && newOrder.clientId === clientId) {
      const orderExists = ordersRef.current.some(order => order.id === newOrder.id);
      if (!orderExists) {
        const updatedOrders = [newOrder, ...ordersRef.current];
        ordersRef.current = updatedOrders;
        onOrdersUpdateRef.current(updatedOrders);
      }
    }
  }, [clientId]);

  const fetchCompleteOrder = useCallback(async (orderId: string) => {
    try {
      const { data: fullOrder, error } = await supabase
        .from('orders')
        .select(`
          *,
          order_items:order_items(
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
        logger.error('Error fetching order', { error, orderId });
        return null;
      }

      return fullOrder ? mapOrderFromDb(fullOrder) : null;
    } catch (error) {
      logger.error('Exception fetching order', { error, orderId });
      return null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!clientId) {
      setIsListening(false);
      return () => { mountedRef.current = false; };
    }

    logger.info('Setting up realtime listeners', { clientId });
    const channel = supabase.channel(`order-updates-${clientId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `client_id=eq.${clientId}`,
        },
        async (payload) => {
          if (!mountedRef.current) return;
          
          logger.info('Order updated', { orderId: payload.new.id });
          
          const updatedOrder = await fetchCompleteOrder(payload.new.id);
          if (updatedOrder && mountedRef.current) {
            updateOrderInList(updatedOrder);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
          filter: `client_id=eq.${clientId}`,
        },
        async (payload) => {
          if (!mountedRef.current) return;
          
          logger.info('New order inserted', { orderId: payload.new.id });
          
          const newOrder = await fetchCompleteOrder(payload.new.id);
          if (newOrder && mountedRef.current) {
            addOrderToList(newOrder);
          }
        }
      );

    channelRef.current = channel;
    channel.subscribe((status) => {
      logger.info('Channel status', { status });
      if (mountedRef.current) setIsListening(status === 'SUBSCRIBED');
    });

    return () => {
      mountedRef.current = false;
      logger.info('Cleaning up realtime listeners', { clientId });
      if (channelRef.current === channel) channelRef.current = null;
      supabase.removeChannel(channel);
      setIsListening(false);
    };
  }, [clientId, fetchCompleteOrder, updateOrderInList, addOrderToList]);

  return {
    isListening
  };
}
