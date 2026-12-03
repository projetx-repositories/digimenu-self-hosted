
import React from "react";
import { OrderStatus } from "@/types/order";

interface OrderStatusProgressProps {
  status: OrderStatus;
}

// Fonction utilitaire pour obtenir l'ordre des statuts
const getStatusOrder = (status: string): number => {
  const statusOrder = {
    pending: 0,
    confirmed: 1,
    preparing: 2,
    ready: 3,
    completed: 4,
    cancelled: -1,
  };
  
  return statusOrder[status as keyof typeof statusOrder] || 0;
};

// Fonction pour traduire les statuts
const getStatusLabel = (status: string): string => {
  const statusLabels = {
    pending: "En attente",
    confirmed: "Confirmé",
    preparing: "Préparation",
    ready: "Prêt",
    completed: "Terminé",
    cancelled: "Annulé",
  };
  
  return statusLabels[status as keyof typeof statusLabels] || status;
};

const OrderStatusProgress: React.FC<OrderStatusProgressProps> = ({ status }) => {
  return (
    <div className="w-full">
      <h4 className="font-medium mb-3">État de votre commande :</h4>
      <div className="relative">
        <ol className="flex justify-between w-full">
          {["pending", "confirmed", "preparing", "ready", "completed"].map((statusStep, index) => {
            const isActive = ["completed", "cancelled"].includes(status) 
              ? status === statusStep 
              : getStatusOrder(status) >= getStatusOrder(statusStep);
            
            return (
              <li 
                key={statusStep} 
                className={`flex flex-col items-center ${isActive ? "text-sapidite-or" : "text-gray-400"}`}
              >
                <div 
                  className={`w-4 h-4 rounded-full mb-1 ${
                    isActive ? "bg-sapidite-or" : "bg-gray-300"
                  }`}
                />
                <span className="text-xs text-center">{getStatusLabel(statusStep)}</span>
              </li>
            );
          })}
        </ol>
        
        {/* Barre de progression */}
        <div className="absolute top-[7px] left-0 w-full h-0.5 bg-gray-300 -z-10" />
        <div 
          className="absolute top-[7px] left-0 h-0.5 bg-sapidite-or -z-10"
          style={{ 
            width: `${
              status === "cancelled" 
                ? "0%" 
                : `${Math.min(
                    100, 
                    (getStatusOrder(status) / 4) * 100
                  )}%`
            }` 
          }}
        />
      </div>
    </div>
  );
};

export default OrderStatusProgress;
