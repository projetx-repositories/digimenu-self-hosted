
import React from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { QrCode, Info } from "lucide-react";
import { TableContext } from "@/hooks/useTableContext";

interface OrderFormAlertsProps {
  isDineInWithoutValidTable: boolean;
  hasTableButOtherMode: boolean;
  tableContext: TableContext;
}

const OrderFormAlerts: React.FC<OrderFormAlertsProps> = ({
  isDineInWithoutValidTable,
  hasTableButOtherMode,
  tableContext,
}) => {
  return (
    <>
      {isDineInWithoutValidTable && (
        <Alert variant="destructive" className="border-red-200 bg-red-50">
          <QrCode className="h-4 w-4" />
          <AlertDescription>
            Scannez le code QR de votre table.
          </AlertDescription>
        </Alert>
      )}

      {hasTableButOtherMode && (
        <Alert className="border-blue-200 bg-blue-50">
          <Info className="h-4 w-4" />
          <AlertDescription>
            Table {tableContext.tableNumber} · Vous avez choisi un autre mode de commande.
          </AlertDescription>
        </Alert>
      )}
    </>
  );
};

export default OrderFormAlerts;
