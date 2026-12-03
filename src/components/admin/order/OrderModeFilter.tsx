
import React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Package, Truck, UtensilsCrossed, Filter } from "lucide-react";

interface OrderModeFilterProps {
  value: string;
  onChange: (value: string) => void;
}

const OrderModeFilter: React.FC<OrderModeFilterProps> = ({ value, onChange }) => {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full">
        <Filter className="h-4 w-4 mr-2" />
        <SelectValue placeholder="Mode de commande" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">
          <div className="flex items-center gap-2">
            <span>Tous les modes</span>
          </div>
        </SelectItem>
        <SelectItem value="pickup">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-blue-600" />
            <span>À emporter</span>
          </div>
        </SelectItem>
        <SelectItem value="delivery">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-green-600" />
            <span>Livraison</span>
          </div>
        </SelectItem>
        <SelectItem value="dine_in">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-sapidite-or" />
            <span>Sur place</span>
          </div>
        </SelectItem>
      </SelectContent>
    </Select>
  );
};

export default OrderModeFilter;
