import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { getPublishedClientThemeCatalog } from "@/services/clientThemeCatalogService";

export function useClientThemeCatalog() {
  return useQuery({
    queryKey: queryKeys.admin.clientThemeCatalog,
    queryFn: getPublishedClientThemeCatalog,
    staleTime: 5 * 60 * 1000,
  });
}
