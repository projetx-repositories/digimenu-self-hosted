import React, { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { useToast } from "@/hooks/use-toast";
import OrderStatusBadge from "@/components/admin/OrderStatusBadge";
import OrderModeBadge from "@/components/admin/OrderModeBadge";
import { OrderStatus, Order } from "@/types/order";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight, FileSearch, Check, Package, Clock, RefreshCw } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { getOrderById } from "@/services/orderService";
import { supabase } from "@/integrations/supabase/client";
import OrderDetailLoadingSkeleton from "@/components/order/OrderDetailLoadingSkeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import { useTenant } from "@/contexts/TenantContext";

const OrderTrackingById = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { getTenantLink } = useTenant();

  const {
    data: order,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery<Order | null>({
    queryKey: queryKeys.client.orderById(orderId ?? ""),
    queryFn: () => getOrderById(orderId ?? ""),
    enabled: !!orderId,
    staleTime: 30 * 1000,
  });

  useEffect(() => {
    if (error) logger.error("Erreur lors du chargement de la commande", { error, orderId });
  }, [error, orderId]);

  // Subscribe to real-time updates for this specific order
  useEffect(() => {
    if (!orderId) return;

    // Create a channel subscription for this specific order
    const channel = supabase
      .channel(`order-${orderId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${orderId}`
        },
        (payload) => {
          const nextStatus = payload.new?.status as OrderStatus | undefined;
          if (!nextStatus) return;

          queryClient.setQueryData<Order | null>(
            queryKeys.client.orderById(orderId),
            (currentOrder) => {
              if (!currentOrder || currentOrder.status === nextStatus) {
                return currentOrder;
              }

              logger.info("Order status updated in realtime", {
                orderId,
                previousStatus: currentOrder.status,
                nextStatus,
              });

              toast({
                title: "Mise à jour de votre commande !",
                description: `Statut: ${getStatusLabel(nextStatus)}`,
                variant: "default",
              });

              return {
                ...currentOrder,
                status: nextStatus,
              };
            }
          );
        }
      )
      .subscribe();

    // Cleanup the subscription when component unmounts
    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, queryClient, toast]);

  // Fonction pour formater la date
  const formatDate = (dateString: string | Date) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  // Calculer le pourcentage de progression basé sur le statut
  const getProgressPercentage = (status: OrderStatus): number => {
    switch (status) {
      case 'pending': return 0;
      case 'confirmed': return 16;
      case 'preparing': return 33;
      case 'ready': return 66;
      case 'completed': return 100;
      case 'cancelled': return 0;
      default: return 0;
    }
  };

  // Récupérer l'icône en fonction du statut
  const getStatusIcon = (status: OrderStatus) => {
    switch (status) {
      case 'pending': 
        return <Clock className="w-8 h-8 text-yellow-500" />;
      case 'confirmed':
        return <Check className="w-8 h-8 text-blue-500" />;
      case 'preparing': 
        return <Package className="w-8 h-8 text-blue-500" />;
      case 'ready': 
        return <Check className="w-8 h-8 text-green-500" />;
      case 'completed': 
        return <Check className="w-8 h-8 text-green-700" />;
      case 'cancelled': 
        return <Clock className="w-8 h-8 text-red-500 opacity-50" />;
      default: 
        return <Clock className="w-8 h-8 text-gray-500" />;
    }
  };

  // S'il est en cours de chargement, afficher un état de chargement
  if (isLoading) {
    return (
      <Layout>
        <div data-testid="order-tracking-detail-surface" className="client-theme-page-surface min-h-full bg-[var(--client-page-bg)] text-[var(--client-text)]">
          <OrderDetailLoadingSkeleton />
        </div>
      </Layout>
    );
  }
  
  // Si une erreur s'est produite ou si la commande n'est pas trouvée
  if (!orderId || error || !order) {
    const message = error ? "Suivi indisponible pour le moment." : "Commande introuvable. Vérifiez votre lien.";

    return (
      <Layout>
        <div data-testid="order-tracking-detail-surface" className="client-theme-page-surface min-h-full bg-[var(--client-page-bg)] text-[var(--client-text)]">
        <section className="relative bg-[var(--client-soft-surface)] py-20">
          <div className="container-custom">
            <div className="text-center max-w-3xl mx-auto">
              <h1 className="mb-6 text-4xl font-heading font-bold text-[var(--client-heading)] md:text-5xl">
                Suivi de commande
              </h1>
              <p className="text-xl leading-relaxed text-[var(--client-text)]/80">
                {message}
              </p>
            </div>
          </div>
        </section>

        <section className="bg-[var(--client-surface)] py-16">
          <div className="container-custom">
            <div className="max-w-2xl mx-auto">
              <Card className="rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] shadow-xl">
                <CardContent className="pt-8 pb-8 text-center">
                  <FileSearch className="h-16 w-16 mx-auto text-gray-400 mb-4" />
                  {error && <Button type="button" variant="outline" disabled={isFetching} onClick={() => void refetch()} className="m-2">
                    {isFetching ? "Chargement…" : "Réessayer"}
                  </Button>}
                  <Button asChild className="rounded-[var(--client-button-radius)] bg-[var(--client-accent)] text-[var(--client-heading)] hover:bg-[var(--client-accent)]/85">
                    <Link to={getTenantLink("/suivi")}>Retour au suivi</Link>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
        </div>
      </Layout>
    );
  }

  // Récupérer le mode de livraison et numéro de table directement de l'order
  const deliveryMethod = (order.delivery_method || 'pickup') as 'pickup' | 'delivery' | 'dine_in';
  const tableNumber = order.table_number;

  return (
    <Layout>
      <div data-testid="order-tracking-detail-surface" className="client-theme-page-surface min-h-full bg-[var(--client-page-bg)] text-[var(--client-text)]">
      <section className="relative bg-[var(--client-soft-surface)] py-20">
        <div className="container-custom">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="mb-6 text-4xl font-heading font-bold text-[var(--client-heading)] md:text-5xl">
              Suivi de commande
            </h1>
            <p className="text-xl leading-relaxed text-[var(--client-text)]/80">
              Suivez l'état de votre commande en temps réel.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[var(--client-surface)] py-16">
        <div className="container-custom">
          <div className="max-w-3xl mx-auto space-y-6">
            {/* Carte de statut en temps réel */}
            <Card className="overflow-hidden rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] shadow-xl">
              <div className="bg-[var(--client-soft-surface)] p-6 pb-4">
                <div className="flex items-center justify-center mb-2">
                  {getStatusIcon(order.status)}
                </div>

                <h2 className="text-center text-2xl font-bold text-[var(--client-heading)]">
                  {getStatusLabel(order.status)}
                </h2>

                <p className="mb-4 text-center text-[var(--client-text)]/75">
                  {getStatusDescription(order.status)}
                </p>

                <Progress className="h-2 mb-4" value={getProgressPercentage(order.status)} />

                <Button type="button" variant="outline" onClick={() => void refetch()} disabled={isFetching} className="mx-auto flex min-h-11 gap-2">
                  <RefreshCw aria-hidden="true" className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                  {isFetching ? "Actualisation…" : "Actualiser la commande"}
                </Button>

                <div className="flex justify-between text-xs text-gray-500 px-1">
                  <span>Reçue</span>
                  <span>Préparation</span>
                  <span>Prête</span>
                  <span>Terminée</span>
                </div>
              </div>
            </Card>

            {/* Détails de la commande */}
            <Card key={order.id} className="rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] shadow-xl">
              <CardHeader className="bg-[var(--client-soft-surface)]">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <CardTitle className="text-xl">
                    Commande #{orderId?.slice(0, 8)}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <OrderModeBadge 
                      deliveryMethod={deliveryMethod}
                      tableNumber={tableNumber}
                    />
                    <OrderStatusBadge status={order.status} />
                  </div>
                </div>
                <CardDescription>
                  Passée le {formatDate(order.createdAt)}
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-6">
                <div className="space-y-4">
                  <div className="flex justify-between border-b pb-2 gap-3">
                    <span className="font-medium">Client</span>
                    <span>{order.customerName}</span>
                  </div>

                  <div className="flex justify-between border-b pb-2 gap-3">
                    <span className="font-medium">Téléphone</span>
                    <span>{order.customerPhone}</span>
                  </div>

                  <div className="flex justify-between border-b pb-2 gap-3">
                    <span className="font-medium">Mode de commande</span>
                    <div>
                      {deliveryMethod === 'dine_in' && tableNumber ? (
                        <span className="font-medium text-sapidite-or">Table {tableNumber}</span>
                      ) : deliveryMethod === 'delivery' ? (
                        <span className="font-medium text-green-600">Livraison</span>
                      ) : (
                        <span className="font-medium text-blue-600">À emporter</span>
                      )}
                    </div>
                  </div>

                  {order.address && (
                    <div className="flex justify-between border-b pb-2 gap-3">
                      <span className="font-medium">Adresse</span>
                      <span>{order.address}</span>
                    </div>
                  )}

                  <div>
                    <h4 className="font-medium mb-2">Articles commandés :</h4>
                    <ul className="space-y-2">
                      {order.items.map((item, index) => (
                        <li 
                          key={index} 
                          className="flex justify-between items-center text-sm gap-3"
                        >
                          <div className="flex items-center">
                            <ArrowRight className="h-4 w-4 mr-2 text-sapidite-or" />
                            <span>
                              {item.quantity} × {item.name}
                            </span>
                          </div>
                          <span>{(item.price * item.quantity).toLocaleString()} FCFA</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {(order.discountAmount ?? 0) > 0 && <div className="flex justify-between text-sm text-[var(--client-muted)]"><span>Code promo {order.couponCode}</span><span>−{order.discountAmount!.toLocaleString()} FCFA</span></div>}
                  <div className="flex justify-between font-bold text-lg pt-2">
                    <span>Total</span>
                    <span>{order.total.toLocaleString()} FCFA</span>
                  </div>
                </div>
              </CardContent>

              {order.notes && (
                <CardFooter className="bg-[var(--client-soft-surface)]">
                  <div className="mt-1 text-sm text-[var(--client-text)]/75">
                    <p><span className="font-medium">Notes :</span> {order.notes}</p>
                  </div>
                </CardFooter>
              )}
            </Card>
          </div>
        </div>
      </section>

      <section className="bg-[var(--client-heading)] py-16">
        <div className="container-custom text-center">
          <h2 className="text-3xl font-heading font-bold text-white mb-6">
            Besoin d'un autre suivi ?
          </h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
            Recherchez une autre commande ou passez une nouvelle commande en ligne.
          </p>
          <div className="flex flex-col sm:flex-row justify-center space-y-4 sm:space-y-0 sm:space-x-4">
            <Button asChild size="lg" className="rounded-[var(--client-button-radius)] bg-[var(--client-accent)] text-[var(--client-heading)] hover:bg-[var(--client-accent)]/85">
              <Link to={getTenantLink("/suivi")}>
                Rechercher une commande
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-[var(--client-button-radius)] border-white text-white hover:bg-white hover:text-[var(--client-heading)]">
              <Link to={getTenantLink("/commander")}>
                Commander
              </Link>
            </Button>
          </div>
        </div>
      </section>
      </div>
    </Layout>
  );
};

// Fonction pour traduire les statuts
const getStatusLabel = (status: string): string => {
  const statusLabels = {
    pending: "En attente",
    confirmed: "Confirmée",
    preparing: "En préparation",
    ready: "Prêt",
    completed: "Terminé",
    cancelled: "Annulé",
  };
  
  return statusLabels[status as keyof typeof statusLabels] || status;
};

// Fonction pour obtenir une description en fonction du statut
const getStatusDescription = (status: OrderStatus): string => {
  switch (status) {
    case 'pending':
      return "Votre commande a été reçue et sera traitée prochainement.";
    case 'confirmed':
      return "Votre commande a été confirmée et va être préparée.";
    case 'preparing':
      return "Nos chefs préparent actuellement votre commande avec soin.";
    case 'ready':
      return "Votre commande est prête ! Elle est disponible pour le retrait.";
    case 'completed':
      return "Votre commande a été récupérée. Bon appétit !";
    case 'cancelled':
      return "Cette commande a été annulée.";
    default:
      return "";
  }
};

export default OrderTrackingById;
