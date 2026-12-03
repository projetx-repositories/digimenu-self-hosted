import React from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Order } from "@/types/order";

interface DashboardChartsProps {
  orders: Order[];
}

const statusLabels: Record<string, string> = {
  pending: "En attente",
  preparing: "En préparation",
  ready: "Prêtes",
  completed: "Terminées",
  cancelled: "Annulées",
};

const statusColors: Record<string, string> = {
  pending: "#A16207",
  preparing: "#722F37",
  ready: "#15803D",
  completed: "#64748B",
  cancelled: "#B91C1C",
};

const DashboardCharts: React.FC<DashboardChartsProps> = ({ orders }) => {
  const last7Days = React.useMemo(() => {
    const data = [];
    const today = new Date();

    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);

      const dayOrders = orders.filter((order) => {
        const orderDate = new Date(order.createdAt);
        orderDate.setHours(0, 0, 0, 0);
        return orderDate.getTime() === date.getTime();
      });

      data.push({
        day: date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""),
        orders: dayOrders.length,
      });
    }

    return data;
  }, [orders]);

  const statusData = React.useMemo(() => {
    const counts = { pending: 0, preparing: 0, ready: 0, completed: 0, cancelled: 0 };

    orders.forEach((order) => {
      if (order.status in counts) {
        counts[order.status as keyof typeof counts] += 1;
      }
    });

    return Object.entries(counts)
      .map(([status, value]) => ({ status, value, label: statusLabels[status], color: statusColors[status] }))
      .filter((item) => item.value > 0);
  }, [orders]);

  const totalStatuses = statusData.reduce((total, item) => total + item.value, 0);

  return (
    <section aria-labelledby="dashboard-activity-title">
      <Card>
      <CardHeader className="pb-4">
        <CardTitle id="dashboard-activity-title" className="text-lg font-semibold">Activité des 7 derniers jours</CardTitle>
        <CardDescription>Commandes reçues par jour</CardDescription>
      </CardHeader>
      <CardContent className="pb-5">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={last7Days} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#E8E6E0" strokeDasharray="2 4" />
              <XAxis axisLine={false} dataKey="day" tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
              <Tooltip
                cursor={{ fill: "#F6EFEF" }}
                contentStyle={{ border: "1px solid #E8E6E0", borderRadius: 8, boxShadow: "0 8px 24px rgb(41 37 32 / 8%)" }}
                formatter={(value: number) => [value, "Commandes"]}
              />
              <Bar dataKey="orders" fill="#722F37" maxBarSize={32} name="Commandes" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <section className="mt-5 border-t border-[#E8E6E0] pt-5" aria-labelledby="order-status-heading">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h3 id="order-status-heading" className="text-sm font-medium text-slate-900">État des commandes</h3>
            <span className="text-xs tabular-nums text-slate-500">{totalStatuses} au total</span>
          </div>
          {statusData.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">Aucune commande enregistrée</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {statusData.map((item) => {
                const percentage = totalStatuses ? Math.round((item.value / totalStatuses) * 100) : 0;

                return (
                  <div key={item.status}>
                    <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                      <span className="flex min-w-0 items-center gap-2 text-slate-700">
                        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                        {item.label}
                      </span>
                      <span className="shrink-0 tabular-nums text-slate-950">{item.value} <span className="text-slate-500">({percentage} %)</span></span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#EFEDE8]">
                      <div className="h-full rounded-full" style={{ width: `${percentage}%`, backgroundColor: item.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </CardContent>
      </Card>
    </section>
  );
};

export default DashboardCharts;
