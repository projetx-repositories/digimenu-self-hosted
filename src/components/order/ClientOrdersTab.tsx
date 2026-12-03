import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FileSearch, User, RefreshCw } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
interface ClientOrdersTabProps {
  clientId: string | null;
  orderCount: number;
  onLoadClientOrders: (clientId: string) => void;
  isSearching: boolean;
}
const ClientOrdersTab: React.FC<ClientOrdersTabProps> = ({
  clientId,
  orderCount,
  onLoadClientOrders,
  isSearching
}) => {
  const isMobile = useIsMobile();
  return <Card className="mb-6 rounded-[var(--client-card-radius)] border border-[var(--client-border)] bg-[var(--client-surface)] text-[var(--client-text)] md:mb-10">
      <CardHeader className={isMobile ? "p-4" : ""}>
        <CardTitle className={`flex items-center gap-2 text-[var(--client-heading)] ${isMobile ? "text-lg" : ""}`}>
          Mes commandes
        </CardTitle>
        <CardDescription className={isMobile ? "text-sm" : "text-base"}>
          {clientId ? ` Votre identifiant personnel ID: ${clientId.slice(0, 8)}` : "Vous n'avez pas encore passé de commande ou vous utilisez un nouvel appareil."}
        </CardDescription>
      </CardHeader>
      <CardContent className={isMobile ? "p-4 pt-0" : ""}>
        {!clientId ? <div className="text-center py-4">
            <FileSearch className={`${isMobile ? "h-8 w-8" : "h-12 w-12"} mx-auto mb-2 text-[var(--client-muted)]`} />
            <p className={`text-[var(--client-muted)] ${isMobile ? "text-sm" : ""}`}>
              Nous utilisons un identifiant unique stocké sur votre appareil pour vous montrer uniquement vos commandes.
              Passez une première commande pour commencer à suivre automatiquement vos commandes ici.
            </p>
          </div> : <div className="text-center py-4">
            {orderCount === 0 && (
              <>
                <User className={`${isMobile ? "h-8 w-8" : "h-12 w-12"} mx-auto mb-2 text-[var(--client-muted)]`} />
                <p className={`text-[var(--client-muted)] ${isMobile ? "text-sm" : ""}`}>
                  Aucune commande n'est encore associée à cet appareil.
                </p>
              </>
            )}
          </div>}
      </CardContent>
      {clientId && <CardFooter className={isMobile ? "p-4 pt-0" : ""}>
          <Button onClick={() => onLoadClientOrders(clientId)} disabled={isSearching} className={`w-full rounded-[var(--client-button-radius)] bg-[var(--client-accent)] text-[var(--client-on-accent)] hover:brightness-95 touch-manipulation ${isMobile ? "h-12 text-base" : ""}`}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isSearching ? "animate-spin" : ""}`} />
            {isSearching ? "Chargement..." : "Actualiser mes commandes"}
          </Button>
        </CardFooter>}
    </Card>;
};
export default ClientOrdersTab;
