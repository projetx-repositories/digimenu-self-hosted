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
import { formatCustomerPhone, validateCustomerPhone } from "@/utils/validators";
import { useTenant } from "@/contexts/TenantContext";
import { resolveClientThemeStyleTokens, toClientThemeCssVariables } from "@/features/client-theme/styleTokens";
import { queryKeys } from "@/lib/queryKeys";
import { quoteCoupon } from "@/services/couponService";
import { Input } from "@/components/ui/input";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onOrderSuccess: () => void;
}

const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose, cartItems, onOrderSuccess }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponQuote, setCouponQuote] = useState<{ code: string; subtotal: number; discount: number; total: number; phone: string; deliveryMethod: "pickup" | "delivery" | "dine_in" } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const couponContextVersion = useRef(0);
  const navigationStarted = useRef(false);
  const { removeDraft } = useFormPersistence("orderForm");
  const { clientTheme, expressTheme, theme, getTenantLink, restaurant } = useTenant();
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
  const subtotal = calculateTotal();
  const appliedQuote = couponQuote?.subtotal === subtotal && couponQuote.code === couponCode.trim().toUpperCase() ? couponQuote : null;

  const invalidateCouponContext = useCallback(() => {
    couponContextVersion.current += 1;
    setCouponQuote(null);
    setCouponError(null);
  }, []);

  const applyCoupon = async (phone: string, deliveryMethod: "pickup" | "delivery" | "dine_in") => {
    if (!restaurant?.id || !couponCode.trim()) return;
    const formattedPhone = formatCustomerPhone(phone);
    if (!validateCustomerPhone(formattedPhone)) {
      setCouponError("Saisissez un numéro valide avant d'appliquer le code.");
      return;
    }
    setCouponLoading(true); setCouponError(null); setCouponQuote(null);
    const contextVersion = couponContextVersion.current;
    try {
      const quote = await quoteCoupon(restaurant.id, couponCode, subtotal, deliveryMethod, formattedPhone, cartItems.map(item => item.item.id));
      if (contextVersion === couponContextVersion.current) {
        setCouponQuote({ code: couponCode.trim().toUpperCase(), subtotal, discount: quote.discount_amount, total: quote.final_total, phone: formattedPhone, deliveryMethod });
      }
    } catch (error) {
      if (contextVersion !== couponContextVersion.current) return;
      const detail = error instanceof Error ? error.message : "";
      setCouponError(/tentatives/i.test(detail) ? "Trop d'essais. Réessayez dans 15 minutes." : /minimum/i.test(detail) ? "Le panier n'atteint pas le minimum requis." : /mode de commande/i.test(detail) ? "Ce code ne s'applique pas à ce mode de commande." : /cette heure/i.test(detail) ? "Ce code n'est pas disponible maintenant." : /panier non eligible/i.test(detail) ? "Ajoutez un plat éligible pour utiliser ce code." : /limite.*client/i.test(detail) ? "Vous avez déjà utilisé ce code." : "Code promo invalide ou expiré.");
    } finally { setCouponLoading(false); }
  };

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
      if (couponCode.trim() && (!appliedQuote || appliedQuote.phone !== formatCustomerPhone(formData.phone) || appliedQuote.deliveryMethod !== formData.deliveryMethod)) {
        toast.error("Vérifiez votre code promo avant de confirmer.");
        return;
      }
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
        couponCode: appliedQuote?.code,
        expectedTotal: appliedQuote?.total,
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
              <OrderForm cartItems={cartItems} onSubmit={handleSubmit} isSubmitting={isSubmitting} onCouponContextChange={invalidateCouponContext}
                renderCoupon={({ phone, deliveryMethod }) => <div className="space-y-2 rounded-xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4">
                  <label htmlFor="checkout-coupon" className="text-sm font-medium text-[var(--client-heading)]">Code promo</label>
                  <div className="flex gap-2"><Input id="checkout-coupon" autoComplete="off" maxLength={32} value={couponCode} placeholder="Votre code" className="min-w-0 border-[var(--client-border)] bg-[var(--client-surface)] text-[var(--client-text)]" onChange={event => { setCouponCode(event.target.value.toUpperCase()); setCouponQuote(null); setCouponError(null); }} />
                    <Button type="button" variant="outline" disabled={!couponCode.trim() || couponLoading || !restaurant?.id} onClick={() => void applyCoupon(phone, deliveryMethod)} className="shrink-0 border-[var(--client-border)] text-[var(--client-heading)]">{couponLoading ? "Vérification…" : "Appliquer"}</Button></div>
                  {couponError && <p role="alert" className="text-sm text-[var(--client-accent)]">{couponError}</p>}
                  {appliedQuote && <p role="status" className="text-sm text-[var(--client-heading)]">Code appliqué : −{appliedQuote.discount.toLocaleString()} FCFA</p>}
                </div>} />
              <div className="rounded-xl border-t border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4">
                {appliedQuote && <div className="mb-2 flex items-center justify-between text-sm text-[var(--client-muted)]"><span>Sous-total</span><span>{subtotal.toLocaleString()} FCFA</span></div>}
                <div className="flex items-center justify-between text-lg font-semibold">
                  <span>Total</span>
                  <span>{(appliedQuote?.total ?? subtotal).toLocaleString()} FCFA</span>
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
