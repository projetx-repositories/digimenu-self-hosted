
import React from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CardFooter } from "@/components/ui/card";
import { OrderStatus } from "@/types/order";

interface OrderStatusControlsProps {
  currentStatus: OrderStatus;
  onStatusChange: (newStatus: OrderStatus) => void;
}

const OrderStatusControls: React.FC<OrderStatusControlsProps> = ({
  currentStatus,
  onStatusChange
}) => {
  const getNextStatusOptions = (status: OrderStatus): OrderStatus[] => {
    switch (status) {
      case "pending":
        return ["confirmed", "cancelled"];
      case "confirmed":
        return ["preparing", "cancelled"];
      case "preparing":
        return ["ready", "cancelled"];
      case "ready":
        return ["completed", "cancelled"];
      case "completed":
      case "cancelled":
        return [];
      default:
        return [];
    }
  };

  const statusOptions = getNextStatusOptions(currentStatus);

  if (statusOptions.length === 0) {
    return null;
  }

  return (
    <CardFooter className="flex-col space-y-2">
      <div className="w-full">
        <Select onValueChange={(value) => onStatusChange(value as OrderStatus)}>
          <SelectTrigger>
            <SelectValue placeholder="Changer le statut" />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((status) => (
              <SelectItem key={status} value={status}>
                {status === "pending" ? "En attente" : 
                 status === "confirmed" ? "Confirmé" :
                 status === "preparing" ? "En préparation" :
                 status === "ready" ? "Prêt" : 
                 status === "completed" ? "Terminé" : "Annulé"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {currentStatus === "ready" && (
        <Button 
          variant="outline" 
          className="w-full"
          onClick={() => onStatusChange("completed")}
        >
          Marquer comme terminé
        </Button>
      )}
    </CardFooter>
  );
};

export default OrderStatusControls;
