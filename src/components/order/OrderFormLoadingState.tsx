
import React from "react";

interface OrderFormLoadingStateProps {
  hasAvailableMethods: boolean;
}

const OrderFormLoadingState: React.FC<OrderFormLoadingStateProps> = ({ hasAvailableMethods }) => {
  if (!hasAvailableMethods) {
    return (
      <div className="text-center p-8">
        <p className="text-red-600 mb-4">Aucun mode de commande n'est actuellement disponible.</p>
        <p className="text-gray-600">Veuillez contacter le restaurant.</p>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center p-8">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sapidite-or"></div>
      <span className="ml-2 text-gray-600">Préparation du formulaire...</span>
    </div>
  );
};

export default OrderFormLoadingState;
