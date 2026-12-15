
import React from "react";
import { CartItem } from "./OrderItem";
import { OrderFormValues } from "@/utils/orderFormValidation";
import OrderFormProvider from "./OrderFormProvider";
import OrderFormContent from "./OrderFormContent";
import OrderFormLoadingState from "./OrderFormLoadingState";
import { Button } from "@/components/ui/button";

interface OrderFormProps {
  cartItems: CartItem[];
  onSubmit: (values: OrderFormValues & { tableId?: string; tableNumber?: string }) => void;
  isSubmitting?: boolean;
  renderCoupon?: (context: { phone: string; deliveryMethod: "pickup" | "delivery" | "dine_in" }) => React.ReactNode;
  onCouponContextChange?: () => void;
}

const OrderForm: React.FC<OrderFormProps> = ({ cartItems, onSubmit, isSubmitting = false, renderCoupon, onCouponContextChange }) => {
  return (
    <OrderFormProvider>
      {({ form, tableContext, deliverySettings, clientId, clientError, retryClient, isLoading, availableMethods }) => {
        const hasAvailableMethods = Object.values(availableMethods).some(Boolean);
        
        if (clientError) {
          return (
            <div role="alert" aria-busy={isLoading} className="rounded-xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-5 text-center">
              <p className="text-sm text-[var(--client-text)]">{clientError}</p>
              <p className="mt-1 text-sm text-[var(--client-muted)]">Votre panier est conservé.</p>
              <Button type="button" variant="outline" className="mt-4" onClick={retryClient} disabled={isLoading}>
                {isLoading ? "Nouvelle tentative..." : "Réessayer"}
              </Button>
            </div>
          );
        }

        if (isLoading) {
          return <OrderFormLoadingState hasAvailableMethods={hasAvailableMethods} />;
        }

        if (!hasAvailableMethods) {
          return <OrderFormLoadingState hasAvailableMethods={false} />;
        }

        return (
          <OrderFormContent
            form={form}
            cartItems={cartItems}
            onSubmit={onSubmit}
            isSubmitting={isSubmitting}
            tableContext={tableContext}
            deliverySettings={deliverySettings}
            clientId={clientId}
            availableMethods={availableMethods}
            renderCoupon={renderCoupon}
            onCouponContextChange={onCouponContextChange}
          />
        );
      }}
    </OrderFormProvider>
  );
};

export default OrderForm;
