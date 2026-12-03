import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Order } from "@/types/order";
import OrderStatusBadge from "./OrderStatusBadge";

interface RecentOrdersProps {
  orders: Order[];
}

const RecentOrders: React.FC<RecentOrdersProps> = ({ orders }) => {
  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const formatTime = (dateString: string | Date) => new Date(dateString).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <section aria-labelledby="recent-orders-title">
      <Card>
      <CardHeader className="pb-4">
        <CardTitle id="recent-orders-title" className="text-lg font-semibold">Commandes récentes</CardTitle>
        <CardDescription>Les 5 dernières commandes à suivre</CardDescription>
      </CardHeader>
      <CardContent className="pb-5">
        {recentOrders.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">Aucune commande active</p>
        ) : (
          <div className="divide-y divide-[#E8E6E0]">
            {recentOrders.map((order) => (
              <article key={order.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium tabular-nums text-slate-950">#{order.id.slice(0, 8)}</span>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <p className="mt-1 truncate text-sm text-slate-600">
                    {order.customerName} <span aria-hidden="true">·</span> {formatTime(order.createdAt)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {order.items.length} article{order.items.length > 1 ? "s" : ""}
                  </p>
                </div>
                <p className="shrink-0 text-right text-sm font-medium tabular-nums text-slate-950">
                  {order.total.toLocaleString("fr-FR")} FCFA
                </p>
              </article>
            ))}
          </div>
        )}
      </CardContent>
      </Card>
    </section>
  );
};

export default RecentOrders;
