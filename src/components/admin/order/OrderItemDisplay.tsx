
import React from "react";
import { Badge } from "@/components/ui/badge";
import { OrderItem } from "@/types/order";
import { logger } from "@/utils/logger";

interface OrderItemDisplayProps {
  item: OrderItem;
  index: number;
}

const OrderItemDisplay: React.FC<OrderItemDisplayProps> = ({ item, index }) => {
  const variants = item.selectedVariants || [];
  
  logger.debug("Order item variants rendered", {
    itemName: item.name,
    variantsCount: variants.length,
    index,
  });

  return (
    <li className="bg-gray-50 p-3 rounded-md">
      <div className="flex justify-between items-start mb-1">
        <span className="font-medium">
          {item.quantity} × {item.name}
        </span>
        <span className="font-medium">{(item.price * item.quantity).toLocaleString()} FCFA</span>
      </div>
      
      {/* Affichage des variants/accompagnements */}
      {variants && Array.isArray(variants) && variants.length > 0 && (
        <div className="mt-2 pl-2 border-l-2 border-sapidite-or bg-amber-50 p-2 rounded">
          <span className="text-sm font-semibold text-sapidite-or mb-1 block">
            Accompagnements sélectionnés ({variants.length}):
          </span>
          <div className="flex flex-wrap gap-1">
            {variants.map((variant, vIndex) => (
              <Badge 
                key={vIndex} 
                variant="secondary" 
                className="text-xs bg-amber-100 text-amber-800 border-amber-200"
              >
                {variant?.name || 'Variant sans nom'}
                {variant?.price && variant.price > 0 && ` (+${variant.price} FCFA)`}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </li>
  );
};

export default OrderItemDisplay;
