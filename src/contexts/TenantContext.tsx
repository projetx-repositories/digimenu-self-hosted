import React, { createContext, useContext, useMemo } from "react";
import { useParams, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { Restaurant } from "@/types/restaurant";
import * as restaurantService from "@/services/restaurantService";
import { useRestaurantTheme } from "@/hooks/useRestaurantTheme";
import { DEFAULT_THEME, ThemeFormValues } from "@/types/theme";
import type { ClientThemeId } from "@/features/client-theme/catalog";
import { EXPRESS_THEME_DEFAULTS, type ResolvedExpressTheme } from "@/features/client-theme/settings";
import { classifyHost } from "@/config/hostRouting";

interface TenantContextType {
  restaurant: Restaurant | null;
  slug: string | null;
  isTenant: boolean;
  isLoading: boolean;
  theme: ThemeFormValues;
  clientTheme: ClientThemeId;
  expressTheme: ResolvedExpressTheme;
  getTenantLink: (path: string) => string;
}

const TenantContext = createContext<TenantContextType>({
  restaurant: null,
  slug: null,
  isTenant: false,
  isLoading: false,
  theme: DEFAULT_THEME,
  clientTheme: "classic",
  expressTheme: EXPRESS_THEME_DEFAULTS,
  getTenantLink: (path: string) => path,
});

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const params = useParams<{ slug?: string }>();

  const pathSlug = useMemo(() => {
    if (params.slug) return params.slug;
    const match = location.pathname.match(/^\/r\/([^/]+)/);
    return match ? match[1] : null;
  }, [params.slug, location.pathname]);

  const isAdminOrSetupRoute =
    location.pathname.startsWith("/admin") || location.pathname.startsWith("/setup");

  const hostInfo = useMemo(() => classifyHost(), []);
  const useRootHostTenant = !pathSlug && !isAdminOrSetupRoute && hostInfo.isRootTenantHost;

  const { data: restaurant, isLoading } = useQuery<Restaurant | null>({
    queryKey: [
      "tenant-restaurant",
      pathSlug || hostInfo.subdomainSlug || hostInfo.customDomain || hostInfo.kind,
    ],
    queryFn: async () => {
      if (pathSlug) {
        return restaurantService.getRestaurantBySlug(pathSlug);
      }

      if (!useRootHostTenant) {
        return null;
      }

      if (hostInfo.customDomain) {
        const byDomain = await restaurantService.getRestaurantByDomain(hostInfo.customDomain);
        if (byDomain) return byDomain;
      }

      if (hostInfo.subdomainSlug) {
        const bySlug = await restaurantService.getRestaurantBySlug(hostInfo.subdomainSlug);
        if (bySlug) return bySlug;
      }

      if (hostInfo.edition === "self_hosted") {
        return restaurantService.getSingleSelfHostedRestaurant();
      }

      return null;
    },
    enabled: Boolean(pathSlug || useRootHostTenant),
    staleTime: 5 * 60 * 1000,
  });

  const resolvedSlug = pathSlug || restaurant?.slug || (useRootHostTenant ? hostInfo.subdomainSlug : null);
  const isTenant = Boolean(pathSlug || useRootHostTenant);

  const { theme, clientTheme, expressTheme } = useRestaurantTheme(restaurant);

  const getTenantLink = useMemo(() => {
    return (path: string) => {
      const cleanPath = path.startsWith("/") ? path : `/${path}`;
      const target = new URL(cleanPath, "https://digimenu.local");
      const scannedTableId = new URLSearchParams(location.search).get("table");
      if (scannedTableId && !target.searchParams.has("table")) {
        target.searchParams.set("table", scannedTableId);
      }

      // Dedicated domain / subdomain / standalone self-hosted: clean root URLs (/commander, /suivi, /contact)
      if (!pathSlug && useRootHostTenant) {
        return `${target.pathname}${target.search}${target.hash}`;
      }

      if (!resolvedSlug) return path;
      return `/r/${resolvedSlug}${target.pathname === "/" ? "" : target.pathname}${target.search}${target.hash}`;
    };
  }, [pathSlug, useRootHostTenant, resolvedSlug, location.search]);

  const value = useMemo(
    () => ({
      restaurant: restaurant || null,
      slug: resolvedSlug,
      isTenant,
      isLoading,
      theme,
      clientTheme,
      expressTheme,
      getTenantLink,
    }),
    [restaurant, resolvedSlug, isTenant, isLoading, theme, clientTheme, expressTheme, getTenantLink],
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
};

export const useTenant = () => useContext(TenantContext);
