
import Dashboard from "@/components/admin/Dashboard"
import TableSessionsPanel from "@/components/admin/TableSessionsPanel";
import * as menuService from '@/services/menuService';
import * as orderService from '@/services/orderService';
import * as tableService from '@/services/tableService';
import { queryKeys } from "@/lib/queryKeys";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

const DashboardPage = () => {
    const { isAdmin, restaurantId } = useAuth();
    const { data, isLoading } = useQuery({
        queryKey: queryKeys.admin.dashboard,
        queryFn: async () => {
            const [menuItems, orders, tables] = await Promise.all([
                menuService.getMenuItems(),
                orderService.getOrders(),
                tableService.getTables(),
            ]);
            return { menuItems, orders, tables };
        },
        enabled: isAdmin,
    });

    return (
        <Dashboard
            sessionsPanel={isAdmin && restaurantId && <TableSessionsPanel key={restaurantId} restaurantId={restaurantId} tables={data?.tables ?? []} />}
            orders={data?.orders || []}
            menuItems={data?.menuItems || []}
            tables={data?.tables || []}
            isLoading={isLoading}
        />
    );
};

export default DashboardPage;
