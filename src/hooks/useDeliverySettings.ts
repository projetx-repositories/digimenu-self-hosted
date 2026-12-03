
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getDeliverySettingsWithDefaults } from "@/services/deliveryService";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";

export const useDeliverySettings = (restaurantId?: string | null) => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.client.deliverySettings(restaurantId ?? "pending"),
    queryFn: () => getDeliverySettingsWithDefaults(restaurantId!),
    enabled: Boolean(restaurantId),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (error) {
      logger.error("Erreur lors du chargement des paramètres de livraison", { error });
    }
  }, [error]);

  const refreshSettings = () => {
    void refetch();
  };

  return {
    settings: data ?? null,
    isLoading: Boolean(restaurantId) && isLoading,
    error: error ? "Impossible de charger les paramètres de livraison" : null,
    refreshSettings
  };
};
