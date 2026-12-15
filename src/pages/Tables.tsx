import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import TablesTab from "@/components/admin/TablesTab";
import TablesLoadingSkeleton from "@/components/admin/TablesLoadingSkeleton";
import TableSessionsPanel from "@/components/admin/TableSessionsPanel";
import RotatingQrDisplay from "@/components/admin/RotatingQrDisplay";
import { getDeliverySettingsWithDefaults } from "@/services/deliveryService";
import { toast } from "@/components/ui/sonner";
import { useAuth } from "@/contexts/AuthContext";
import { queryKeys } from "@/lib/queryKeys";
import * as tableService from "@/services/tableService";
import type { Table } from "@/types/table";
import { logger } from "@/utils/logger";

const TablesPage = () => {
  const { isAdmin, restaurant, restaurantId } = useAuth();
  const queryClient = useQueryClient();
  const { data: tables = [], isLoading, error } = useQuery<Table[]>({
    queryKey: queryKeys.admin.tables,
    queryFn: tableService.getTables,
    enabled: isAdmin,
  });
  const { data: deliverySettings } = useQuery({
    queryKey: queryKeys.admin.deliverySettings(restaurantId ?? "pending"),
    queryFn: () => getDeliverySettingsWithDefaults(restaurantId!),
    enabled: isAdmin && Boolean(restaurantId),
  });

  useEffect(() => {
    if (error) {
      logger.error("Error fetching tables", { error });
      toast.error("Erreur lors du chargement des tables");
    }
  }, [error]);

  const refreshTables = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.tables }),
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
    ]);
  };

  return isLoading ? (
    <TablesLoadingSkeleton />
  ) : (
    <TablesTab
      tables={tables}
      restaurantSlug={restaurant?.slug ?? ""}
      onRefreshTables={refreshTables}
      sessionsPanel={restaurantId ? (
        <div className="space-y-4">
          {deliverySettings?.dine_in_enabled && deliverySettings.dine_in_verification_mode === "rotating_qr" ? (
            <RotatingQrDisplay restaurantId={restaurantId} />
          ) : null}
          <TableSessionsPanel restaurantId={restaurantId} tables={tables} />
        </div>
      ) : null}
    />
  );
};

export default TablesPage;
