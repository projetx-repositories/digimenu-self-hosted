
import React from "react";
import { OrderItem } from "@/types/order";
import OrderItemDisplay from "./OrderItemDisplay";

interface OrderItemsListProps {
  items: OrderItem[];
}

const OrderItemsList: React.FC<OrderItemsListProps> = ({ items }) => {
  return (
    <div className="pt-2 border-t">
      <span className="font-medium">Articles:</span>
      <ul className="mt-2 space-y-2">
        {items.map((item, index) => (
          <OrderItemDisplay 
            key={index} 
            item={item} 
            index={index} 
          />
        ))}
      </ul>
    </div>
  );
};

export default OrderItemsList;
