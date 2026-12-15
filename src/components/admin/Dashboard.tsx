import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Order } from "@/types/order";
import { MenuItem } from "@/components/menu/MenuItemCard";
import DashboardMetrics from "./DashboardMetrics";
import DashboardCharts from "./DashboardCharts";
import RecentOrders from "./RecentOrders";
import { useIsTablet } from "@/hooks/use-tablet";
import DashboardLoadingSkeleton from "./DashboardLoadingSkeleton";
import SecurityTab from "./SecurityTab";
import type { Table } from "@/types/table";
import AdminPageHeader from "./AdminPageHeader";
import { LayoutDashboard } from "lucide-react";
import { useAdminRealtime } from "@/contexts/AdminRealtimeContext";
import AdminRealtimeStatus from "./AdminRealtimeStatus";

interface DashboardProps {
  sessionsPanel?: React.ReactNode;
  orders: Order[];
  menuItems: MenuItem[];
  tables: Table[];
  isLoading?: boolean;
}

const Dashboard: React.FC<DashboardProps> = ({
  orders,
  menuItems,
  tables,
  sessionsPanel,
  isLoading = false,
}) => {
  const isTablet = useIsTablet();
  const { connectionState } = useAdminRealtime();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayOrders = orders.filter((order) => {
    const orderDate = new Date(order.createdAt);
    orderDate.setHours(0, 0, 0, 0);
    return orderDate.getTime() === today.getTime();
  });

  const activeOrders = orders.filter((order) => ["pending", "preparing", "ready"].includes(order.status));
  const todayRevenue = todayOrders.reduce((sum, order) => sum + order.total, 0);
  const activeTables = tables.filter((table) => table.is_active);
  const inactiveTables = tables.filter((table) => !table.is_active);

  const popularItems = React.useMemo(() => {
    const itemCounts = new Map<string, { name: string; count: number; revenue: number }>();

    orders.forEach((order) => {
      order.items.forEach((item) => {
        const existing = itemCounts.get(item.menuItemId) || { name: item.name, count: 0, revenue: 0 };
        existing.count += item.quantity;
        existing.revenue += item.price * item.quantity;
        itemCounts.set(item.menuItemId, existing);
      });
    });

    return Array.from(itemCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [orders]);

  if (isLoading) {
    return <DashboardLoadingSkeleton />;
  }

  return (
    <div className={isTablet ? "space-y-4" : "space-y-4 sm:space-y-6"}>
      <AdminPageHeader
        title="Tableau de bord"
        description="Suivez les commandes, la carte et le service d'aujourd'hui."
        icon={LayoutDashboard}
        action={<AdminRealtimeStatus state={connectionState} />}
      />

      <DashboardMetrics
        todayOrders={todayOrders.length}
        activeOrders={activeOrders.length}
        todayRevenue={todayRevenue}
        totalMenuItems={menuItems.length}
        activeTables={activeTables.length}
        inactiveTables={inactiveTables.length}
        totalTables={tables.length}
        alertCount={0}
      />
      {sessionsPanel}

      <div className={`grid grid-cols-1 ${isTablet ? "gap-4" : "gap-4 sm:gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]"}`}>
        <DashboardCharts orders={orders} />

        <Card>
          <CardHeader className={isTablet ? "px-4 py-4" : "pb-4"}>
            <CardTitle className="text-lg font-semibold">Plats populaires</CardTitle>
            <CardDescription>Les 5 plats les plus commandés</CardDescription>
          </CardHeader>
          <CardContent className={isTablet ? "px-4 pb-4" : "pb-5"}>
            <div className="divide-y divide-[#E8E6E0]">
              {popularItems.map((item, index) => (
                <div key={item.name} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="w-5 shrink-0 text-sm tabular-nums text-slate-500">{index + 1}</span>
                    <span className="truncate text-sm font-medium text-slate-900">{item.name}</span>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-medium tabular-nums text-slate-950">{item.count} cmd.</div>
                    <div className="text-xs tabular-nums text-slate-500">{item.revenue.toLocaleString("fr-FR")} FCFA</div>
                  </div>
                </div>
              ))}
              {popularItems.length === 0 && (
                <p className="py-16 text-center text-sm text-slate-500">Aucune donnée disponible</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <RecentOrders orders={activeOrders} />
      <SecurityTab tables={tables} />
    </div>
  );
};

export default Dashboard;
