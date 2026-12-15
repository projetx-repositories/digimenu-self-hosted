
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { UseFormReturn } from "react-hook-form";
import { toast } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { CartItem } from "./OrderItem";
import { useTableContext } from "@/hooks/useTableContext";
import { useDeliverySettings } from "@/hooks/useDeliverySettings";
import OrderModeIndicator from "./OrderModeIndicator";
import OrderFormFields from "./OrderFormFields";
import OrderFormAlerts from "./OrderFormAlerts";
import OrderFormSubmit from "./OrderFormSubmit";
import DineInQrCheck from "./DineInQrCheck";
import DineInLocationCheck from "./DineInLocationCheck";
import DineInTableQrScanner from "./DineInTableQrScanner";
import { OrderFormValues, validateCart } from "@/utils/orderFormValidation";
import { logger } from "@/utils/logger";
import { trackUserAction } from "@/hooks/usePerformanceMonitoring";
import { getLocationAuthorization } from "@/services/dineInLocationService";
import { getTableSessionAuthorization } from "@/services/dineInAccessService";
import {
  cancelTableSessionJoinRequest,
  getTableSessionJoinRequest,
  requestTableSessionMembership,
  type JoinRequestResult,
} from "@/services/tableSessionMembershipService";

interface OrderFormContentProps {
  form: UseFormReturn<OrderFormValues>;
  cartItems: CartItem[];
  onSubmit: (values: OrderFormValues & { tableId?: string; tableNumber?: string }) => void | Promise<void>;
  isSubmitting: boolean;
  tableContext: ReturnType<typeof useTableContext>;
  deliverySettings: ReturnType<typeof useDeliverySettings>;
  clientId: string | null;
  availableMethods: {
    pickup: boolean;
    delivery: boolean;
    dine_in: boolean;
  };
  renderCoupon?: (context: { phone: string; deliveryMethod: "pickup" | "delivery" | "dine_in" }) => React.ReactNode;
  onCouponContextChange?: () => void;
}

const OrderFormContent: React.FC<OrderFormContentProps> = ({
  form,
  cartItems,
  onSubmit,
  isSubmitting,
  tableContext,
  deliverySettings,
  clientId,
  availableMethods,
  renderCoupon,
  onCouponContextChange,
}) => {
  const [stage, setStage] = useState<"details" | "table_scan" | "verification" | "join_pending">("details");
  const [checkingAuthorizations, setCheckingAuthorizations] = useState(false);
  const [tableScanPendingId, setTableScanPendingId] = useState<string | null>(null);
  const [tableScanError, setTableScanError] = useState<string | null>(null);
  const [tableWasScanned, setTableWasScanned] = useState(false);
  const submissionLock = useRef(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const cartValidation = useMemo(() => validateCart(cartItems), [cartItems]);
  const currentDeliveryMethod = form.watch("deliveryMethod");
  const customerPhone = form.watch("phone");
  useEffect(() => { onCouponContextChange?.(); }, [customerPhone, currentDeliveryMethod, onCouponContextChange]);
  const [authorizedTableId, setAuthorizedTableId] = useState<string | null>(null);
  const [locationAuthorizedTableId, setLocationAuthorizedTableId] = useState<string | null>(null);
  const [joinRequestId, setJoinRequestId] = useState<string | null>(null);
  const [joinRequestExpired, setJoinRequestExpired] = useState(false);
  const qrAuthorized = Boolean(tableContext.tableId) && authorizedTableId === tableContext.tableId;
  const locationAuthorized = Boolean(tableContext.tableId) && locationAuthorizedTableId === tableContext.tableId;
  const handleQrAuthorizedChange = useCallback((authorized: boolean) => {
    setAuthorizedTableId(authorized ? tableContext.tableId : null);
  }, [tableContext.tableId]);
  const handleLocationAuthorizedChange = useCallback((authorized: boolean) => {
    setLocationAuthorizedTableId(authorized ? tableContext.tableId : null);
  }, [tableContext.tableId]);
  const requiresQr = currentDeliveryMethod === "dine_in" &&
    deliverySettings.settings?.dine_in_verification_mode === "rotating_qr";
  const requiresLocation = currentDeliveryMethod === "dine_in";

  useEffect(() => {
    if (stage !== "join_pending" || !joinRequestId) return;
    let active = true;
    const checkRequest = async () => {
      try {
        const request = await getTableSessionJoinRequest(joinRequestId);
        if (!active) return;
        if (request.status === "approved") {
          setJoinRequestId(null);
          setJoinRequestExpired(false);
          setStage("verification");
          toast.success("Accès autorisé. Vous pouvez confirmer votre commande.");
        } else if (request.status === "rejected") {
          setJoinRequestId(null);
          setStage("details");
          toast.error("L’appareil hôte a refusé l’accès à cette table.");
        } else if (request.status === "expired" || request.status === "cancelled") {
          setJoinRequestId(null);
          setJoinRequestExpired(true);
          setStage("details");
          toast.info("La demande a expiré. Vous pouvez en envoyer une nouvelle.");
        }
      } catch {
        // Keep the request screen and retry on the next poll; the user can still cancel.
      }
    };
    void checkRequest();
    const interval = window.setInterval(() => void checkRequest(), 2000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [stage, joinRequestId]);

  useEffect(() => {
    if (!tableScanPendingId || tableContext.validatedTableId !== tableScanPendingId) return;
    if (tableContext.isTableOrder && tableContext.tableId === tableScanPendingId) {
      setTableWasScanned(true);
      setTableScanError(null);
      setTableScanPendingId(null);
      setStage("details");
      toast.success(`Table ${tableContext.tableNumber ?? ""} reconnue. Continuez pour vérifier votre présence.`);
      return;
    }

    setTableScanPendingId(null);
    setTableScanError("Cette table n’a pas été trouvée pour ce restaurant. Scannez le QR de la bonne table.");
  }, [tableScanPendingId, tableContext.validatedTableId, tableContext.isTableOrder, tableContext.tableId, tableContext.tableNumber]);

  const handleTableDetected = (tableId: string) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("table", tableId);
    setTableScanError(null);
    setTableScanPendingId(tableId);
    setSearchParams(nextParams, { replace: true });
  };

  const isDineInWithoutValidTable = useMemo(() => {
    return currentDeliveryMethod === 'dine_in' && !tableContext.isTableOrder;
  }, [currentDeliveryMethod, tableContext.isTableOrder]);

  const hasTableButOtherMode = useMemo(() => {
    return tableContext.isTableOrder && currentDeliveryMethod !== 'dine_in';
  }, [tableContext.isTableOrder, currentDeliveryMethod]);

  const isValidToSubmit = useMemo(() => {
    return Boolean(!isSubmitting &&
           cartValidation.isValid && 
           clientId && 
           !isDineInWithoutValidTable &&
           (!requiresQr || qrAuthorized) &&
           (!requiresLocation || locationAuthorized) && !checkingAuthorizations);
  }, [isSubmitting, cartValidation.isValid, clientId, isDineInWithoutValidTable, requiresQr, qrAuthorized, requiresLocation, locationAuthorized, checkingAuthorizations]);

  const submitOrder = async (values: OrderFormValues, verified?: { location: boolean; qr: boolean }) => {
    if (submissionLock.current) return;
    submissionLock.current = true;
    logger.info("Order form submission started", { 
      deliveryMethod: values.deliveryMethod,
      hasTable: tableContext.isTableOrder,
      cartItemsCount: cartItems.length 
    });
    
    if (!cartValidation.isValid) {
      toast.error(cartValidation.message);
      submissionLock.current = false;
      return;
    }

    if (!clientId || clientId.trim() === '') {
      toast.error("Rechargez la page pour commander.");
      submissionLock.current = false;
      return;
    }

    if (!availableMethods[values.deliveryMethod]) {
      toast.error("Choisissez un autre mode de commande.");
      submissionLock.current = false;
      return;
    }

    if (values.deliveryMethod === 'dine_in' && !tableContext.isTableOrder) {
      toast.error("Scannez le code QR de votre table.");
      submissionLock.current = false;
      return;
    }

    if (values.deliveryMethod === "dine_in" && requiresQr && !(verified?.qr ?? qrAuthorized)) {
      toast.error("Scannez le code QR actuel du restaurant.");
      submissionLock.current = false;
      return;
    }
    if (values.deliveryMethod === "dine_in" && requiresLocation && !(verified?.location ?? locationAuthorized)) {
      toast.error("Vérifiez votre position à table.");
      submissionLock.current = false;
      return;
    }

    const submitData = {
      ...values,
      deliveryMethod: values.deliveryMethod,
      clientId: clientId,
      ...(values.deliveryMethod === 'dine_in' && tableContext.isTableOrder && {
        tableId: tableContext.tableId,
        tableNumber: tableContext.tableNumber,
      }),
    };

    trackUserAction('order_form_submit', {
      deliveryMethod: values.deliveryMethod,
      hasTable: tableContext.isTableOrder,
      cartTotal: cartItems.reduce((sum, item) => sum + (item.item.price * item.quantity), 0),
    });

    logger.info("Order form data prepared", { deliveryMethod: submitData.deliveryMethod });
    try {
      await onSubmit(submitData);
    } finally {
      submissionLock.current = false;
    }
  };

  const handleContinue = async () => {
    if (submissionLock.current || isSubmitting || checkingAuthorizations) return;
    submissionLock.current = true;
    try {
      const valid = await form.trigger();
      if (!valid) return;
      const values = form.getValues();
      if (!cartValidation.isValid) {
        toast.error(cartValidation.message);
        return;
      }
      if (!clientId) {
        toast.error("Rechargez la page pour commander.");
        return;
      }
      if (!availableMethods[values.deliveryMethod]) {
        toast.error("Choisissez un autre mode de commande.");
        return;
      }
      if (values.deliveryMethod !== "dine_in") {
        submissionLock.current = false;
        await submitOrder(values);
        return;
      }
      if ((!tableContext.isTableOrder || !tableContext.tableId) && tableContext.isLoading) {
        toast.info("Vérification de votre table en cours…");
        return;
      }
      if (!tableContext.isTableOrder || !tableContext.tableId) {
        setTableScanError(null);
        setStage("table_scan");
        return;
      }

      setCheckingAuthorizations(true);
      const [locationAuthorization, qrAuthorization] = await Promise.all([
        locationAuthorized ? Promise.resolve(true) : getLocationAuthorization(tableContext.tableId).then(Boolean).catch(() => false),
        !requiresQr || qrAuthorized
          ? Promise.resolve(true)
          : getTableSessionAuthorization(tableContext.tableId).then(Boolean).catch(() => false),
      ]);
      if (locationAuthorization) setLocationAuthorizedTableId(tableContext.tableId);
      if (qrAuthorization && requiresQr) setAuthorizedTableId(tableContext.tableId);
      if (locationAuthorization && (!requiresQr || qrAuthorization)) {
        let access: JoinRequestResult;
        try {
          access = await requestTableSessionMembership(tableContext.tableId, values.name, values.phone);
        } catch {
          toast.error("Impossible de vérifier l’accès à cette table. Réessayez.");
          return;
        }
        setJoinRequestExpired(false);
        if (access.status === "pending" && access.request_id) {
          setJoinRequestId(access.request_id);
          setStage("join_pending");
          return;
        }
        if (access.status === "rejected") {
          toast.error("L’appareil hôte a refusé l’accès à cette table.");
          return;
        }
        submissionLock.current = false;
        await submitOrder(values, { location: locationAuthorization, qr: qrAuthorization });
        return;
      }
      setStage("verification");
    } finally {
      submissionLock.current = false;
      setCheckingAuthorizations(false);
    }
  };

  const handleFinalSubmit = (values: OrderFormValues) => {
    if (!isValidToSubmit) return;
    void submitOrder(values);
  };

  return (
    <form onSubmit={stage === "details" ? (event) => { event.preventDefault(); void handleContinue(); } : form.handleSubmit(handleFinalSubmit)} className="space-y-6">
      <input type="hidden" {...form.register("clientId")} value={clientId || ""} />

      <div aria-label="Étapes de commande" className="flex items-center gap-2 text-xs font-medium text-[var(--client-muted)]">
        <span className={`rounded-full px-3 py-1.5 ${stage === "details" ? "bg-[var(--client-accent)] text-[var(--client-on-accent)]" : "bg-[var(--client-soft-surface)] text-[var(--client-heading)]"}`}>1 · Informations</span>
        {currentDeliveryMethod === "dine_in" && <>
          <span className="h-px flex-1 bg-[var(--client-border)]" aria-hidden="true" />
          <span className={`rounded-full px-3 py-1.5 ${stage === "table_scan" ? "bg-[var(--client-accent)] text-[var(--client-on-accent)]" : tableContext.isTableOrder ? "bg-[var(--client-soft-surface)] text-[var(--client-heading)]" : "bg-[var(--client-soft-surface)]"}`}>2 · Table</span>
          <span className="h-px flex-1 bg-[var(--client-border)]" aria-hidden="true" />
          <span className={`rounded-full px-3 py-1.5 ${stage === "verification" ? "bg-[var(--client-accent)] text-[var(--client-on-accent)]" : "bg-[var(--client-soft-surface)]"}`}>3 · Présence</span>
        </>}
      </div>
      
      {stage === "details" && <>
      {joinRequestExpired && <p role="status" className="rounded-lg border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-3 text-sm text-[var(--client-heading)]">La demande précédente a expiré. Continuez pour demander à nouveau l’accès.</p>}
      <OrderFormAlerts
        isDineInWithoutValidTable={isDineInWithoutValidTable}
        hasTableButOtherMode={hasTableButOtherMode}
        tableContext={tableContext}
      />
      
      <OrderModeIndicator
        deliveryMethod={currentDeliveryMethod as 'pickup' | 'delivery' | 'dine_in'}
        tableNumber={currentDeliveryMethod === 'dine_in' && tableContext.isTableOrder ? tableContext.tableNumber : undefined}
        tableName={currentDeliveryMethod === 'dine_in' && tableContext.isTableOrder ? tableContext.tableName : undefined}
      />
      
      <OrderFormFields
        form={form}
        tableContext={tableContext}
        availableMethods={availableMethods}
        isSubmitting={isSubmitting}
      />
      {renderCoupon?.({ phone: customerPhone, deliveryMethod: currentDeliveryMethod })}
      {tableWasScanned && currentDeliveryMethod === "dine_in" && tableContext.isTableOrder && <p role="status" className="rounded-lg border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-3 text-sm text-[var(--client-heading)]">Table {tableContext.tableNumber} reconnue. Continuez pour vérifier votre présence.</p>}
      </>}

      {stage === "table_scan" && (
        <DineInTableQrScanner
          isResolving={Boolean(tableScanPendingId)}
          error={tableScanError}
          onTableDetected={handleTableDetected}
          onCancel={() => { setStage("details"); setTableScanError(null); }}
        />
      )}

      {stage === "verification" && <div className="space-y-4" aria-live="polite">
        <div className="rounded-xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4">
          <p className="font-medium text-[var(--client-heading)]">Vérifiez les éléments requis pour commander à cette table.</p>
          <p className="mt-1 text-sm text-[var(--client-muted)]">Vos informations et votre panier sont conservés.</p>
        </div>
      {requiresLocation && locationAuthorized ? (
        <p role="status" className="rounded-xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4 text-sm font-medium text-[var(--client-heading)]">Présence déjà vérifiée pour cette table.</p>
      ) : requiresLocation && tableContext.tableId ? (
        <DineInLocationCheck key={tableContext.tableId} tableId={tableContext.tableId}
          clientId={clientId} onAuthorizedChange={handleLocationAuthorizedChange} />
      ) : null}

      {requiresQr && qrAuthorized ? (
        <p role="status" className="rounded-xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-4 text-sm font-medium text-[var(--client-heading)]">QR déjà vérifié pour cette table.</p>
      ) : requiresQr && tableContext.tableId ? (
        <DineInQrCheck key={tableContext.tableId} tableId={tableContext.tableId}
          clientId={clientId} onAuthorizedChange={handleQrAuthorizedChange} />
      ) : null}
      </div>}

      {stage === "join_pending" && <section className="space-y-4 rounded-2xl border border-[var(--client-border)] bg-[var(--client-soft-surface)] p-5 text-center" aria-live="polite">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-[var(--client-accent)]/10 text-[var(--client-accent)]">
          <span className="size-3 animate-pulse rounded-full bg-current motion-reduce:animate-none" aria-hidden="true" />
        </div>
        <div>
          <h3 className="font-semibold text-[var(--client-heading)]">Validation de l’accès</h3>
          <p className="mt-1 text-sm text-[var(--client-muted)]">Le premier appareil de cette session doit autoriser votre téléphone. Votre panier est conservé.</p>
        </div>
        <Button type="button" variant="outline" className="min-h-11 w-full" onClick={async () => {
          if (joinRequestId) {
            try { await cancelTableSessionJoinRequest(joinRequestId); } catch { /* It may have just been decided. */ }
          }
          setJoinRequestId(null);
          setStage("details");
        }}>Annuler la demande</Button>
      </section>}

      {stage === "details" ? (
        <>
          <Button type="submit" className="w-full bg-[var(--client-accent)] text-[var(--client-on-accent)] hover:brightness-95" disabled={isSubmitting || checkingAuthorizations || tableContext.isLoading || !cartValidation.isValid}>
            {isSubmitting ? "Création de la commande…" : checkingAuthorizations ? "Vérification…" : currentDeliveryMethod === "dine_in" ? "Continuer" : "Confirmer la commande"}
          </Button>
          {!cartValidation.isValid && <p className="text-center text-sm text-red-600">{cartValidation.message}</p>}
          {isDineInWithoutValidTable && <p className="text-center text-sm text-red-600">Scannez le code QR de votre table pour commander sur place.</p>}
        </>
      ) : stage === "verification" ? (
        <div className="flex gap-3">
          <Button type="button" variant="outline" className="min-h-11 flex-1" onClick={() => setStage("details")} disabled={isSubmitting}>Retour</Button>
          <OrderFormSubmit
            isSubmitting={isSubmitting}
            isValidToSubmit={isValidToSubmit}
            className="flex-1"
          />
        </div>
      ) : null}
    </form>
  );
};

export default OrderFormContent;
