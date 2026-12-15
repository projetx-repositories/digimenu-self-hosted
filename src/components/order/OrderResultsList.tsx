
import React from "react";
import { Order } from "@/types/order";
import OrderStatusBadge from "@/components/admin/OrderStatusBadge";
import OrderModeBadge from "@/components/admin/OrderModeBadge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight } from "lucide-react";
import OrderStatusProgress from "./OrderStatusProgress";

interface OrderResultsListProps {
  orders: Order[];
  activeTab: "search" | "myOrders";
}

const OrderResultsList: React.FC<OrderResultsListProps> = ({ orders, activeTab }) => {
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

  if (orders.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h2 className="text-center text-2xl font-semibold text-[var(--client-heading)]">
        {activeTab === "myOrders" ? "Vos commandes" : "Résultats de la recherche"}
      </h2>
      
      {orders.map((order) => {
        // Récupérer le mode de livraison et numéro de table directement de l'order
        const deliveryMethod = (order.delivery_method || 'pickup') as 'pickup' | 'delivery' | 'dine_in';
        const tableNumber = order.table_number;
        
        return (
          <Card key={order.id} className="overflow-hidden rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] text-[var(--client-text)]">
            <CardHeader className="bg-[var(--client-soft-surface)]">
              <div className="flex flex-wrap justify-between items-center">
                <CardTitle className="text-xl text-[var(--client-heading)]">
                  Commande #{order.id.slice(0, 8)}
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
                <div className="flex justify-between border-b pb-2">
                  <span className="font-medium">Client</span>
                  <span>{order.customerName}</span>
                </div>
                
                <div className="flex justify-between border-b pb-2">
                  <span className="font-medium">Téléphone</span>
                  <span>{order.customerPhone}</span>
                </div>
                
                <div className="flex justify-between border-b pb-2">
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
                  <div className="flex justify-between border-b pb-2">
                    <span className="font-medium">Adresse</span>
                    <span>{order.address}</span>
                  </div>
                )}
                
                <div>
                  <h4 className="font-medium mb-2">Articles commandés :</h4>
                  <ul className="space-y-3">
                    {order.items.map((item, index) => {
                      return (
                        <li 
                          key={index} 
                          className="rounded-[var(--client-button-radius)] bg-[var(--client-soft-surface)] p-3"
                        >
                          <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center">
                              <ArrowRight className="h-4 w-4 mr-2 text-sapidite-or" />
                              <span className="font-medium">
                                {item.quantity} × {item.name}
                              </span>
                            </div>
                            <span className="font-medium">{(item.price * item.quantity).toLocaleString()} FCFA</span>
                          </div>
                          
                          {/* Affichage des variants/accompagnements */}
                          {item.selectedVariants && item.selectedVariants.length > 0 && (
                            <div className="ml-6 mt-2 p-2 bg-amber-50 rounded border-l-2 border-sapidite-or">
                              <span className="text-sm font-semibold text-sapidite-or mb-1 block">
                                Options sélectionnées:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {item.selectedVariants.map((variant, vIndex) => (
                                  <Badge 
                                    key={vIndex} 
                                    variant="secondary" 
                                    className="text-xs bg-amber-100 text-amber-800 border-amber-200"
                                  >
                                    {variant.name}
                                    {variant.price > 0 && ` (+${variant.price} FCFA)`}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
                
                {(order.discountAmount ?? 0) > 0 && <div className="flex justify-between text-sm text-[var(--client-muted)]"><span>Code promo {order.couponCode}</span><span>−{order.discountAmount!.toLocaleString()} FCFA</span></div>}
                <div className="flex justify-between font-bold text-lg pt-2">
                  <span>Total</span>
                  <span>{order.total.toLocaleString()} FCFA</span>
                </div>
              </div>
            </CardContent>
            
            <CardFooter className="flex-col items-start bg-[var(--client-soft-surface)]">
              <OrderStatusProgress status={order.status} />
              
              {order.notes && (
                <div className="mt-4 w-full">
                  <div className="bg-amber-50 border-l-4 border-amber-200 p-3 rounded">
                    <p className="text-sm">
                      <span className="font-medium text-amber-700">Notes spéciales :</span>
                      <span className="ml-2 text-gray-700">{order.notes}</span>
                    </p>
                  </div>
                </div>
              )}
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
};

export default OrderResultsList;
