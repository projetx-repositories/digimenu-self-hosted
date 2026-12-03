import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Package, Truck, UtensilsCrossed } from "lucide-react";

interface OrderModeIndicatorProps {
  deliveryMethod: "pickup" | "delivery" | "dine_in";
  tableNumber?: string | null;
  tableName?: string | null;
}

const OrderModeIndicator: React.FC<OrderModeIndicatorProps> = ({
  deliveryMethod,
  tableNumber,
  tableName,
}) => {
  const getModeConfig = () => {
    switch (deliveryMethod) {
      case "pickup":
        return { title: "Commande à emporter", description: "Retrait au restaurant", icon: Package };
      case "delivery":
        return { title: "Commande en livraison", description: "Livraison à domicile", icon: Truck };
      case "dine_in":
        return {
          title: "Commande sur place",
          description: tableNumber ? `Table ${tableNumber}${tableName ? ` (${tableName})` : ""}` : "Consommation au restaurant",
          icon: UtensilsCrossed,
        };
      default:
        return { title: "Mode de commande", description: "Mode inconnu", icon: MapPin };
    }
  };

  const config = getModeConfig();
  const Icon = config.icon;

  return (
    <Card className="border-[var(--client-border)] bg-[var(--client-soft-surface)] text-[var(--client-text)]">
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-[var(--client-control-surface)] p-2">
            <Icon className="h-5 w-5 text-[var(--client-accent)]" />
          </div>
          <div>
            <h4 className="font-medium text-[var(--client-heading)]">{config.title}</h4>
            <p className="text-sm text-[var(--client-muted)]">{config.description}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default OrderModeIndicator;
