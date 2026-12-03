import React from "react";
import ClientPageLoading from "@/components/layout/ClientPageLoading";

const OrderDetailLoadingSkeleton: React.FC = () => {
  return <ClientPageLoading variant="detail" withTopOffset message="Chargement de la commande..." />;
};

export default OrderDetailLoadingSkeleton;
