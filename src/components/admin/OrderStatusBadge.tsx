
import React from "react";
import { Badge } from "@/components/ui/badge";
import { OrderStatus } from "@/types/order";

interface OrderStatusBadgeProps {
  status: OrderStatus;
}

export const getOrderStatusColor = (status: OrderStatus): string => {
  switch (status) {
    case "pending":
      return "bg-yellow-500";
    case "confirmed":
      return "bg-blue-400";
    case "preparing":
      return "bg-blue-600";
    case "ready":
      return "bg-green-500";
    case "completed":
      return "bg-green-700";
    case "cancelled":
      return "bg-red-500";
    default:
      return "bg-gray-500";
  }
};

const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({ status }) => {
  const { label, className } = getStatusConfig(status);

  return <Badge variant="outline" className={`border ${className}`}>{label}</Badge>;
};

const getStatusConfig = (status: OrderStatus) => {
  switch (status) {
    case "pending":
      return { label: "En attente", className: "border-[#E5D4AF] bg-[#FCF8ED] text-[#8A6508]" };
    case "confirmed":
      return { label: "Confirmé", className: "border-[#C9D6E6] bg-[#F4F8FC] text-[#48657F]" };
    case "preparing":
      return { label: "En préparation", className: "border-[#CBB7BA] bg-[#F6EFEF] text-[#722F37]" };
    case "ready":
      return { label: "Prêt", className: "border-[#BFD8C7] bg-[#F3FAF5] text-[#27633C]" };
    case "completed":
      return { label: "Terminé", className: "border-[#D7DED9] bg-[#F7F8F7] text-[#536157]" };
    case "cancelled":
      return { label: "Annulé", className: "border-[#E6C7C7] bg-[#FCF5F5] text-[#9E3F3F]" };
    default:
      return { label: status, className: "border-[#E8E6E0] bg-[#F7F7F5] text-slate-600" };
  }
};

export default OrderStatusBadge;
