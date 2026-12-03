import React from "react";
import ClientPageLoading from "@/components/layout/ClientPageLoading";

const OrderTrackingLoadingSkeleton: React.FC = () => {
  return <ClientPageLoading variant="tracking" withTopOffset message="Chargement du suivi..." />;
};

export default OrderTrackingLoadingSkeleton;
