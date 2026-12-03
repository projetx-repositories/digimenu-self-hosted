
import React from "react";
import { Button } from "@/components/ui/button";
import { MenuItem } from "@/components/menu/MenuItemCard";
import { SelectedVariant } from "@/types/variant";
import { Plus, Minus } from "lucide-react";

export interface CartItem {
  item: MenuItem;
  quantity: number;
  selectedVariants?: SelectedVariant[];
}

interface OrderItemProps {
  cartItem: CartItem;
  onUpdateQuantity: (item: MenuItem, quantity: number, selectedVariants?: SelectedVariant[]) => void;
}

const OrderItem: React.FC<OrderItemProps> = ({ cartItem, onUpdateQuantity }) => {
  const { item, quantity, selectedVariants } = cartItem;
  
  const calculateItemTotal = () => {
    const variantsTotal = selectedVariants ? 
      selectedVariants.reduce((sum, variant) => sum + variant.price, 0) : 0;
    return (item.price + variantsTotal) * quantity;
  };
  
  return (
    <div className="flex items-center py-4 border-b border-gray-200">
      <div className="w-16 h-16 rounded-md overflow-hidden">
        <img
          src={item.image}
          alt={item.name}
          className="h-full w-full object-cover"
        />
      </div>
      
      <div className="ml-4 flex-grow">
        <h4 className="font-medium">{item.name}</h4>
        {selectedVariants && selectedVariants.length > 0 && (
          <div className="text-xs text-gray-600 mt-1">
            {selectedVariants.map((variant, index) => (
              <span key={variant.variantId}>
                {variant.name}
                {variant.price > 0 && ` (+${variant.price} FCFA)`}
                {index < selectedVariants.length - 1 && ", "}
              </span>
            ))}
          </div>
        )}
        <p className="text-sm text-gray-500">
          {calculateItemTotal().toLocaleString()} FCFA total
        </p>
      </div>
      
      <div className="flex items-center space-x-2">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onUpdateQuantity(item, Math.max(0, quantity - 1), selectedVariants)}
          disabled={quantity <= 1}
        >
          <Minus className="h-4 w-4" />
        </Button>
        
        <span className="w-6 text-center">{quantity}</span>
        
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onUpdateQuantity(item, quantity + 1, selectedVariants)}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default OrderItem;
