import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { CartItem } from "./OrderItem";
import { createOrder } from "@/services/orderService";
import OrderForm from "./OrderForm";
import { OrderFormValues } from "@/utils/orderFormValidation";
import { handleOrderCreationError } from "@/utils/errorHandler";
import { useFormPersistence } from "@/hooks/persistence/useFormPersistence";
import { logger } from "@/utils/logger";
import { validateCustomerPhone } from "@/utils/validators";
import { useTenant } from "@/contexts/TenantContext";
import { resolveClientThemeStyleTokens, toClientThemeCssVariables } from "@/features/client-theme/styleTokens";
import { queryKeys } from "@/lib/queryKeys";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onOrderSuccess: () => void;
}

const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose, cartItems, onOrderSuccess }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);
  const navigationStarted = useRef(false);
  const { removeDraft } = useFormPersistence("orderForm");
  const { clientTheme, expressTheme, theme, getTenantLink } = useTenant();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const dialogThemeStyle = toClientThemeCssVariables(resolveClientThemeStyleTokens(clientTheme, theme, expressTheme));

  const calculateTotal = () => cartItems.reduce((total, cartItem) => {
    let price = cartItem.item.price;
    if (cartItem.selectedVariants) {
      price += cartItem.selectedVariants.reduce((sum, variant) => sum + variant.price, 0);
    }
    return total + price * cartItem.quantity;
  }, 0);

  const goToTracking = useCallback(() => {
    if (navigationStarted.current || !successOrderId) return;
    navigationStarted.current = true;
    void queryClient.invalidateQueries({ queryKey: queryKeys.client.orders });
    void queryClient.invalidateQueries({ queryKey: queryKeys.client.orderByIdRoot });
    navigate(getTenantLink("/suivi"));
    onOrderSuccess();
  }, [getTenantLink, navigate, onOrderSuccess, queryClient, successOrderId]);

  useEffect(() => {
    if (!isOpen || !successOrderId) return;
    const timer = window.setTimeout(goToTracking, 3500);
    return () => window.clearTimeout(timer);
  }, [goToTracking, isOpen, successOrderId]);

  const handleSubmit = async (formData: OrderFormValues & { tableId?: string; tableNumber?: string }) => {
    setIsSubmitting(true);
    try {
      if (!validateCustomerPhone(formData.phone)) {
        toast.error("Vérifiez le numéro et son indicatif.");
        return;
      }

      logger.info("Création de commande depuis la modale de checkout");
      const orderData = {
        name: formData.name,
        phone: formData.phone,
        address: formData.address || "",
        notes: formData.notes || "",
        clientId: formData.clientId,
        deliveryMethod: formData.deliveryMethod,
        tableId: formData.tableId || "",
        tableNumber: formData.tableNumber || "",
      };

      const result = await createOrder(orderData, cartItems);
      removeDraft();
      setSuccessOrderId(result.orderId);
    } catch (error) {
      logger.error("Erreur lors de la création de la commande depuis le checkout", { error });
      const secureError = handleOrderCreationError(error);
      toast.error(secureError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !successOrderId) onClose(); }}>
      <DialogContent data-client-theme={clientTheme} style={dialogThemeStyle}
        className={`checkout-modal mx-auto max-h-[min(90dvh,850px)] w-[calc(100%-24px)] overflow-y-auto border-[var(--client-border)] bg-[var(--client-surface)] p-5 text-[var(--client-text)] shadow-2xl sm:w-full sm:max-w-lg sm:rounded-[var(--client-theme-shell-radius)] sm:p-7 ${clientTheme === "cafe-peach" ? "rounded-[24px]" : clientTheme === "express-red" ? "rounded-2xl" : "rounded-lg"}`}>
        {successOrderId ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center py-8 text-center" role="status" aria-live="polite">
            <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--client-soft-surface)] text-[var(--client-accent)]">
              <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
            </span>
            <DialogHeader>
              <DialogTitle className="text-2xl font-semibold tracking-tight text-[var(--client-heading)]">Commande enregistrée</DialogTitle>
            </DialogHeader>
            <p className="mt-3 max-w-sm text-sm leading-6 text-[var(--client-muted)]">
              Votre commande a bien été créée. Vous pouvez suivre son évolution depuis la page de suivi.
            </p>
            <p className="mt-3 text-xs text-[var(--client-muted)]">Référence · {successOrderId.slice(0, 8).toUpperCase()}</p>
            <Button type="button" onClick={goToTracking} className="mt-7 min-h-12 w-full gap-2 rounded-[var(--client-button-radius)] bg-[var(--client-accent)] text-[var(--client-on-accent)] hover:brightness-95">
              <ClipboardList className="h-4 w-4" aria-hidden="true" /> Voir le suivi
            </Button>
            <p className="mt-3 text-xs text-[var(--client-muted)]">Redirection automatique dans quelques instants…</p>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold tracking-tight text-[var(--client-heading)] sm:text-2xl">Finaliser votre commande</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <OrderForm cartItems={cartItems} onSubmit={handleSubmit} isSubmitting={isSubmitting} />
              <div className="rounded-xl border-t border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4">
                <div className="flex items-center justify-between text-lg font-semibold">
                  <span>Total</span>
                  <span>{calculateTotal().toLocaleString()} FCFA</span>
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default CheckoutModal;
