
import React from "react";

interface OrderDetailsProps {
  customerName: string;
  customerPhone: string;
  address?: string;
  notes?: string;
  pickupTime?: string;
  total: number;
}

const OrderDetails: React.FC<OrderDetailsProps> = ({
  customerName,
  customerPhone,
  address,
  notes,
  pickupTime,
  total
}) => {
  return (
    <div className="space-y-3">
      <div className="flex justify-between">
        <span className="font-medium">Client:</span>
        <span>{customerName}</span>
      </div>
      <div className="flex justify-between">
        <span className="font-medium">Téléphone:</span>
        <span>{customerPhone}</span>
      </div>
      {address && (
        <div className="flex justify-between">
          <span className="font-medium">Adresse:</span>
          <span className="text-sm text-right max-w-[200px]">{address}</span>
        </div>
      )}
      
      {notes && (
        <div className="pt-2 border-t">
          <span className="font-medium text-amber-600">Notes spéciales:</span>
          <p className="mt-1 text-sm bg-amber-50 p-2 rounded border-l-4 border-amber-200">
            {notes}
          </p>
        </div>
      )}
      
      {pickupTime && (
        <div className="pt-2">
          <span className="font-medium">Heure de retrait:</span>
          <p className="mt-1 text-sm">{pickupTime}</p>
        </div>
      )}
      
      <div className="pt-2 border-t flex justify-between font-bold text-lg">
        <span>Total:</span>
        <span>{total.toLocaleString()} FCFA</span>
      </div>
    </div>
  );
};

export default OrderDetails;
