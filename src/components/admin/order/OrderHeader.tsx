
import React from "react";
import { Badge } from "@/components/ui/badge";
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getOrderStatusColor } from "../OrderStatusBadge";
import { OrderStatus } from "@/types/order";

interface OrderHeaderProps {
  orderId: string;
  status: OrderStatus;
  createdAt: string | Date;
}

const OrderHeader: React.FC<OrderHeaderProps> = ({ orderId, status, createdAt }) => {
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

  const statusColor = getOrderStatusColor(status);

  return (
    <CardHeader className="bg-slate-50">
      <div className="flex justify-between items-start mb-2">
        <CardTitle className="text-lg">
          Commande #{orderId.slice(0, 8)}
        </CardTitle>
        <Badge variant="outline" className={`${statusColor} capitalize`}>
          {status === "pending" ? "En attente" : 
           status === "confirmed" ? "Confirmé" :
           status === "preparing" ? "En préparation" :
           status === "ready" ? "Prêt" : 
           status === "completed" ? "Terminé" : "Annulé"}
        </Badge>
      </div>
      <CardDescription>
        {formatDate(createdAt)}
      </CardDescription>
    </CardHeader>
  );
};

export default OrderHeader;
