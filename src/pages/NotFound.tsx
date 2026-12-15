import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { logger } from "@/utils/logger";
import { useTenant } from "@/contexts/TenantContext";
import RouteProblemScreen from "@/components/errors/RouteProblemScreen";
import { resolveClientThemeStyleTokens, toClientThemeCssVariables } from "@/features/client-theme/styleTokens";
import ClientPageLoading from "@/components/layout/ClientPageLoading";

const NotFound = () => {
  const location = useLocation();
  const tenant = useTenant();
  const tenantPath = location.pathname.match(/^\/r\/[^/]+/)?.[0];
  const isAdmin = location.pathname === "/admin" || location.pathname.startsWith("/admin/");
  const audience = tenantPath ? "client" : isAdmin ? "admin" : "public";
  const restaurantUnavailable = Boolean(tenantPath && !tenant.isLoading && !tenant.restaurant);

  useEffect(() => {
    logger.warn("404 route access", { pathname: location.pathname });
  }, [location.pathname]);

  if (tenantPath && tenant.isLoading) {
    return <ClientPageLoading message="Chargement du restaurant..." />;
  }

  return (
    <RouteProblemScreen
      audience={audience}
      kind={restaurantUnavailable ? "restaurant-unavailable" : "not-found"}
      returnHref={tenantPath && !restaurantUnavailable ? `${tenantPath}/commander` : isAdmin ? "/admin/dashboard" : "/"}
      returnLabel={tenantPath ? "Retour à la carte" : isAdmin ? "Retour à l’administration" : "Accueil DigiMenu"}
      restaurantName={tenant.restaurant?.name}
      restaurantLogoUrl={tenant.restaurant?.logo_url}
      restaurantUnavailable={restaurantUnavailable}
      clientStyle={tenantPath ? toClientThemeCssVariables(resolveClientThemeStyleTokens(tenant.clientTheme, tenant.theme, tenant.expressTheme)) : undefined}
    />
  );
};

export default NotFound;
