import React from "react";
import { Order, OrderStatus } from "@/types/order";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, MapPin, Phone, User } from "lucide-react";
import OrderStatusBadge from "./OrderStatusBadge";
import OrderModeBadge from "./OrderModeBadge";
import { useIsTablet } from "@/hooks/use-tablet";

interface AdminOrderProps {
  order: Order & { delivery_method?: string; table_number?: string };
  onStatusChange: (orderId: string, newStatus: OrderStatus) => void;
  isRealtimeUpdate?: boolean;
  isStatusUpdating?: boolean;
}

const nextStatusMap: Record<OrderStatus, OrderStatus | null> = {
  pending: "confirmed",
  confirmed: "preparing",
  preparing: "ready",
  ready: "completed",
  completed: null,
  cancelled: null,
};

const nextStatusLabels: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirmer",
  preparing: "Commencer",
  ready: "Prête",
  completed: "Terminer",
};

const formatOrderDate = (date: string | Date) => new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
}).format(new Date(date));

const AdminOrder: React.FC<AdminOrderProps> = ({ order, onStatusChange, isRealtimeUpdate = false, isStatusUpdating = false }) => {
  const isTablet = useIsTablet();
  const nextStatus = nextStatusMap[order.status];
  const canAdvance = nextStatus !== null;
  const canCancel = order.status !== "completed" && order.status !== "cancelled";
  const requiresManualApproval = order.dine_in_approval_status === "pending";
  const deliveryMethod = (order.delivery_method || "pickup") as "pickup" | "delivery" | "dine_in";
  const tableNumber = order.table_number;
  const originLabel = deliveryMethod === "dine_in" && tableNumber
    ? `Table ${tableNumber}`
    : deliveryMethod === "delivery"
      ? "Livraison"
      : "À emporter";

  return (
    <Card
      role="article"
      aria-label={`Commande ${order.id.slice(0, 8)}`}
      aria-live={isRealtimeUpdate ? "polite" : undefined}
      data-realtime-update={isRealtimeUpdate ? "true" : undefined}
      data-order-card="true"
      aria-busy={isStatusUpdating}
      className={`flex h-full w-full flex-col overflow-hidden border-[#E8E6E0] bg-[#FCFCFA] motion-safe:transition-colors motion-safe:duration-500 ${isRealtimeUpdate ? "border-[#A85A62] bg-[#FFFCFC] ring-2 ring-[#722F37]/10" : ""}`}
    >
      <CardHeader className={isTablet ? "border-b border-[#E8E6E0] bg-white px-4 pb-4 pt-4" : "border-b border-[#E8E6E0] bg-white px-5 pb-4 pt-5"}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base font-medium text-slate-950">
                <span className="tabular-nums">Commande #{order.id.slice(0, 8)}</span>
              </CardTitle>
              <OrderStatusBadge status={order.status} />
              {requiresManualApproval && <span className="rounded-md border border-[#DCC9CB] bg-[#FCF8F8] px-2 py-1 text-xs font-medium text-[#722F37]">À valider</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
              <span>{formatOrderDate(order.createdAt)}</span>
              <span className="h-1 w-1 rounded-full bg-slate-300" aria-hidden="true" />
              <span>{originLabel}</span>
            </div>
          </div>

          <div data-order-total="true" className="flex shrink-0 flex-col items-end gap-2 text-right">
            <OrderModeBadge deliveryMethod={deliveryMethod} tableNumber={tableNumber} />
            <span className="text-lg font-medium tabular-nums text-slate-950">
              {order.total.toLocaleString("fr-FR")} FCFA
            </span>
            {(order.discountAmount ?? 0) > 0 && <span className="text-xs text-slate-600">Code {order.couponCode} · −{order.discountAmount!.toLocaleString("fr-FR")} FCFA</span>}
          </div>
        </div>
      </CardHeader>

      <CardContent className={`flex flex-1 flex-col ${isTablet ? "px-4 pb-4 pt-4" : "px-5 pb-5 pt-5"}`}>
        <div className={`flex-1 ${isTablet ? "space-y-4" : "space-y-5"}`}>
          <section data-order-customer="true" aria-label="Informations client" className="rounded-xl border border-[#E8E6E0] bg-white p-4">
            <div className={`grid grid-cols-1 text-sm ${isTablet ? "gap-2" : "gap-3"}`}>
              <div className="flex items-center gap-2.5">
                <User className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={1.75} />
                <span className="font-medium text-slate-950">{order.customerName}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={1.75} />
                <span className="text-slate-700">{order.customerPhone}</span>
              </div>
              {order.address && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" strokeWidth={1.75} />
                  <span className="text-slate-600">{order.address}</span>
                </div>
              )}
            </div>
          </section>

          <section data-order-items="true" aria-labelledby={`order-items-${order.id}`}>
            <div className="mb-3 flex items-center justify-between">
              <h3 id={`order-items-${order.id}`} className="text-sm font-medium text-slate-950">Articles commandés</h3>
              <span className="text-xs tabular-nums text-slate-500">{order.items.length} article{order.items.length > 1 ? "s" : ""}</span>
            </div>
            <div className="divide-y divide-[#E8E6E0] overflow-hidden rounded-xl border border-[#E8E6E0] bg-white">
              {order.items.map((item, index) => (
                <div key={`${item.name}-${index}`} className="flex justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-slate-950">{item.name}</span>
                    {item.selectedVariants && item.selectedVariants.length > 0 && (
                      <div className="mt-1 text-xs text-slate-600">
                        + {item.selectedVariants.map((variant) => variant.name).join(", ")}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right text-slate-700">
                    <div className="tabular-nums">×{item.quantity}</div>
                    <div className="text-xs tabular-nums text-slate-600">
                      {(item.price * item.quantity).toLocaleString("fr-FR")} FCFA
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {order.notes && (
            <section aria-labelledby={`order-notes-${order.id}`} className="rounded-xl border border-[#E7D9DA] bg-[#FCF8F8] p-4">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#722F37]" strokeWidth={1.75} />
                <h3 id={`order-notes-${order.id}`} className="text-sm font-medium text-slate-950">Notes</h3>
              </div>
              <p className="mt-2 text-sm leading-5 text-slate-700">{order.notes}</p>
            </section>
          )}
        </div>

        <div className={`mt-auto flex gap-2 border-t border-[#E8E6E0] ${isTablet ? "pt-3" : "pt-4"}`}>
          {canAdvance && (
            <Button
              disabled={isStatusUpdating}
              onClick={() => onStatusChange(order.id, nextStatus)}
              className={`flex-1 ${isTablet ? "h-9 text-sm" : ""}`}
            >
              {isStatusUpdating ? "Mise à jour…" : requiresManualApproval ? "Valider la commande" : nextStatusLabels[nextStatus] || "Suivant"}
            </Button>
          )}
          {canCancel && (
            <Button
              disabled={isStatusUpdating}
              variant="outline"
              onClick={() => onStatusChange(order.id, "cancelled")}
              className={`border-[#E6C7C7] text-[#9E3F3F] hover:bg-[#FCF5F5] hover:text-[#7E3030] ${isTablet ? "h-9 text-sm" : ""}`}
            >
              {requiresManualApproval ? "Refuser" : "Annuler"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default AdminOrder;
