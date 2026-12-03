
import React from "react";
import { Badge } from "@/components/ui/badge";
import { Package, Truck, UtensilsCrossed } from "lucide-react";

interface OrderModeBadgeProps {
  deliveryMethod: 'pickup' | 'delivery' | 'dine_in';
  tableNumber?: string | null;
  className?: string;
}

const OrderModeBadge: React.FC<OrderModeBadgeProps> = ({ 
  deliveryMethod, 
  tableNumber, 
  className = "" 
}) => {
  const getModeConfig = () => {
    switch (deliveryMethod) {
      case 'pickup':
        return {
          label: 'À emporter',
          icon: Package,
          variant: 'secondary' as const,
          className: 'border-[#E8E6E0] bg-[#F7F7F5] text-slate-700'
        };
      case 'delivery':
        return {
          label: 'Livraison',
          icon: Truck,
          variant: 'secondary' as const,
          className: 'border-[#E8E6E0] bg-[#F7F7F5] text-slate-700'
        };
      case 'dine_in':
        return {
          label: tableNumber ? `Table ${tableNumber}` : 'Sur place',
          icon: UtensilsCrossed,
          variant: 'secondary' as const,
          className: 'border-[#CBB7BA] bg-[#F6EFEF] text-[#722F37]'
        };
      default:
        return {
          label: 'Inconnu',
          icon: Package,
          variant: 'outline' as const,
          className: 'border-[#E8E6E0] bg-[#F7F7F5] text-slate-600'
        };
    }
  };

  const config = getModeConfig();
  const Icon = config.icon;

  return (
    <Badge 
      variant={config.variant}
      className={`flex items-center gap-1 ${config.className} ${className}`}
    >
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
};

export default OrderModeBadge;
