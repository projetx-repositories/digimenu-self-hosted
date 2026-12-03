import React, { useEffect, useState } from "react";
import Layout from "@/components/layout/Layout";
import ClientOrdersTab from "@/components/order/ClientOrdersTab";
import OrderResultsList from "@/components/order/OrderResultsList";
import OrderTrackingLoadingSkeleton from "@/components/order/OrderTrackingLoadingSkeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { useRealTimeOrders } from "@/hooks/useRealTimeOrders";
import { useSecureOrderTracking } from "@/hooks/useSecureOrderTracking";
import { useTenant } from "@/contexts/TenantContext";

const OrderTracking = () => {
  const isMobile = useIsMobile();
  const { clientTheme } = useTenant();
  const [hasCheckedClientId, setHasCheckedClientId] = useState(false);
  const {
    orders,
    setOrders,
    isLoadingOrders,
    clientId,
    initializeClientId,
    loadClientOrders,
  } = useSecureOrderTracking();

  // Hook pour les mises à jour temps réel
  useRealTimeOrders({
    orders,
    onOrdersUpdate: setOrders,
    clientId,
  });

  // Initialiser l'ID client au chargement
  useEffect(() => {
    const initClient = async () => {
      const storedClientId = await initializeClientId();
      if (storedClientId && storedClientId.trim() !== '') {
        await loadClientOrders(storedClientId);
      } else {
        setOrders([]);
      }
      setHasCheckedClientId(true);
    };
    void initClient();
  }, [initializeClientId, loadClientOrders, setOrders]);

  const handleRefreshOrders = () => {
    if (clientId) {
      void loadClientOrders(clientId);
    }
  };

  if (!hasCheckedClientId) {
    return <Layout>
        <div
          data-testid="order-tracking-surface"
          data-client-theme-surface={clientTheme}
          className="client-theme-page-surface min-h-full bg-[var(--client-page-bg)] text-[var(--client-text)]"
        >
          <OrderTrackingLoadingSkeleton />
        </div>
      </Layout>;
  }

  return <Layout>
      <div
        data-testid="order-tracking-surface"
        data-client-theme-surface={clientTheme}
        className="client-theme-page-surface min-h-full bg-[var(--client-page-bg)] text-[var(--client-text)]"
      >
      <div className={isMobile ? 'pt-14' : 'pt-16 md:pt-20'}>
        <div className={`container-custom ${isMobile ? "py-6" : "py-12"}`}>
          <div className={`text-center ${isMobile ? "mb-6" : "mb-8"}`}>
            <h1 className={`${isMobile ? 'text-xl' : 'text-2xl md:text-3xl'} font-heading font-bold text-[var(--client-heading)] ${isMobile ? 'mb-1' : 'mb-2'}`}>
              Suivi de commande
            </h1>
            <p className={`mx-auto max-w-2xl text-[var(--client-text)]/80 ${isMobile ? "text-base px-4" : "text-lg"}`}>
              Retrouvez uniquement les commandes passées depuis cet appareil. Pour des raisons de sécurité, la recherche publique a été désactivée.
            </p>
          </div>

          <div className={isMobile ? "px-4" : ""}>
            <div className="max-w-3xl mx-auto">
              <ClientOrdersTab
                clientId={clientId}
                orderCount={orders.length}
                onLoadClientOrders={handleRefreshOrders}
                isSearching={isLoadingOrders}
              />
            </div>

            <OrderResultsList orders={orders} activeTab="myOrders" />
          </div>
        </div>
      </div>
      </div>
    </Layout>;
};
export default OrderTracking;
