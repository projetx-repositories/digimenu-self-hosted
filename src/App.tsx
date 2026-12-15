import React, { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider } from "@/components/ui/sidebar";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route, Outlet, useLocation } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { TenantProvider } from "./contexts/TenantContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import LazyWrapper from "./components/LazyWrapper";
import AdminLayoutSkeleton from "./components/layouts/AdminLayoutSkeleton";
import NewAdminLayout from "./components/layouts/NewAdminLayout";
import { logger } from "./utils/logger";
import { lazyWithRecovery } from "./utils/lazyWithRecovery";
import DocumentMetadata from "./components/metadata/DocumentMetadata";
import { env } from "./config/env";
import { classifyHost } from "./config/hostRouting";
import { fetchPlatformSettings } from "./services/platformSetupService";

const Order = lazyWithRecovery("page:Order", () => import("./pages/Order"));
const OrderTracking = lazyWithRecovery(
  "page:OrderTracking",
  () => import("./pages/OrderTracking"),
);
const OrderTrackingById = lazyWithRecovery(
  "page:OrderTrackingById",
  () => import("./pages/OrderTrackingById"),
);
const Contact = lazyWithRecovery("page:Contact", () => import("./pages/Contact"));
const NotFound = lazyWithRecovery("page:NotFound", () => import("./pages/NotFound"));
const AdminLogin = lazyWithRecovery(
  "page:AdminLogin",
  () => import("./pages/AdminLogin"),
);
const DashboardPage = lazyWithRecovery(
  "page:Dashboard",
  () => import("./pages/Dashboard"),
);
const MenuPage = lazyWithRecovery("page:Menu", () => import("./pages/Menu"));
const CategoriesPage = lazyWithRecovery(
  "page:Categories",
  () => import("./pages/Categories"),
);
const VariantsPage = lazyWithRecovery(
  "page:Variants",
  () => import("./pages/Variants"),
);
const OrdersPage = lazyWithRecovery("page:Orders", () => import("./pages/Orders"));
const SettingsPage = lazyWithRecovery(
  "page:Settings",
  () => import("./pages/Settings"),
);
const DineInAreaPage = lazyWithRecovery(
  "page:DineInArea",
  () => import("./pages/DineInArea"),
);
const TablesPage = lazyWithRecovery("page:Tables", () => import("./pages/Tables"));
const AddMenuPage = lazyWithRecovery(
  "page:AddMenu",
  () => import("./pages/AddMenu"),
);
const EditMenuPage = lazyWithRecovery(
  "page:EditMenu",
  () => import("./pages/EditMenu"),
);
const TenantCommandRedirect = lazyWithRecovery(
  "component:TenantCommandRedirect",
  () => import("./components/routing/TenantCommandRedirect"),
);
const ThemeCustomizationPage = lazyWithRecovery(
  "page:ThemeCustomization",
  () => import("./pages/ThemeCustomization"),
);
const ClientThemeStorePage = lazyWithRecovery(
  "page:ClientThemeStore",
  () => import("./pages/ClientThemeStore"),
);
const SetupWizardPage = lazyWithRecovery(
  "page:SetupWizard",
  () => import("./pages/SetupWizardPage"),
);

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return "Unknown error";
  }
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: unknown) => {
        logger.warn("Query retry", {
          failureCount,
          error: getErrorMessage(error),
        });
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
    },
    mutations: {
      retry: 1,
      onError: (error: unknown) => {
        logger.error("Mutation error", { error: getErrorMessage(error) });
      },
    },
  },
});

const RootEntryRoute: React.FC = () => {
  const location = useLocation();
  const { data: platformSettings } = useQuery({
    queryKey: ["platform-settings"],
    queryFn: fetchPlatformSettings,
    enabled: !env.isTest,
    staleTime: 5 * 60 * 1000,
  });

  if (platformSettings && platformSettings.setup_completed === false) {
    return <Navigate to="/setup" replace />;
  }

  const hostInfo = classifyHost();

  // Dedicated Admin hostname (e.g. admin.digimenu.com or admin.monresto.com)
  if (hostInfo.kind === "admin_surface") {
    return <Navigate to="/admin" replace />;
  }

  // Dedicated restaurant domain/subdomain OR standalone restaurateur self-hosted edition
  if (hostInfo.isRootTenantHost) {
    return <Navigate to={`/commander${location.search}`} replace />;
  }

  const effectiveMode = platformSettings?.deployment_mode || env.deployment.mode;
  const effectiveSlug = platformSettings?.default_tenant_slug || env.deployment.defaultTenantSlug;

  if (effectiveMode === "single" && effectiveSlug) {
    return <Navigate to={`/r/${encodeURIComponent(effectiveSlug)}/commander${location.search}`} replace />;
  }

  return <Navigate to="/admin" replace />;
};

const RootStorefrontOrLegacyRoute: React.FC<{ element: React.ReactElement }> = ({ element }) => {
  const hostInfo = classifyHost();
  if (hostInfo.isRootTenantHost) {
    return <LazyWrapper>{element}</LazyWrapper>;
  }
  return <Navigate to="/admin" replace />;
};

const RootRedirectOrLegacyRoute: React.FC = () => {
  const location = useLocation();
  const hostInfo = classifyHost();
  if (hostInfo.isRootTenantHost) {
    return <Navigate to={`/commander${location.search}`} replace />;
  }
  return <Navigate to="/admin" replace />;
};

const AdminHostBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const hostInfo = classifyHost();

  useEffect(() => {
    if (!hostInfo.allowAdminOnHost && hostInfo.externalAdminOrigin) {
      window.location.replace(
        `${hostInfo.externalAdminOrigin}${location.pathname}${location.search}${location.hash}`,
      );
    }
  }, [hostInfo, location]);

  if (!hostInfo.allowAdminOnHost) {
    if (hostInfo.externalAdminOrigin) {
      return null;
    }
    return <Navigate to="/commander" replace />;
  }

  return <>{children}</>;
};

const AdminLayoutWrapper = React.memo(() => (
  <AdminHostBoundary>
    <ProtectedRoute>
      <SidebarProvider>
        <NewAdminLayout>
          <Outlet />
        </NewAdminLayout>
      </SidebarProvider>
    </ProtectedRoute>
  </AdminHostBoundary>
));

AdminLayoutWrapper.displayName = "AdminLayoutWrapper";

const App = () => {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter
              future={{
                v7_startTransition: true,
                v7_relativeSplatPath: true,
              }}
            >
              <TenantProvider>
                <DocumentMetadata />
                <Routes>
                  <Route path="/" element={<RootEntryRoute />} />
                  <Route
                    path="/setup"
                    element={
                      <LazyWrapper>
                        <SetupWizardPage />
                      </LazyWrapper>
                    }
                  />

                  {/* Root storefront routes (active on restaurant custom domains, <slug>.saas.tld & self-hosted restaurateur servers) */}
                  <Route path="/commander" element={<RootStorefrontOrLegacyRoute element={<Order />} />} />
                  <Route path="/suivi" element={<RootStorefrontOrLegacyRoute element={<OrderTracking />} />} />
                  <Route path="/tracking/:orderId" element={<RootStorefrontOrLegacyRoute element={<OrderTrackingById />} />} />
                  <Route path="/contact" element={<RootStorefrontOrLegacyRoute element={<Contact />} />} />
                  <Route path="/menu" element={<RootRedirectOrLegacyRoute />} />
                  <Route path="/a-propos" element={<RootRedirectOrLegacyRoute />} />
                  <Route path="/reserver" element={<RootRedirectOrLegacyRoute />} />

                  {/* Path-scoped multi-tenant routes (/r/:slug/*) */}
                  <Route path="/r/:slug" element={<LazyWrapper><TenantCommandRedirect /></LazyWrapper>} />
                  <Route path="/r/:slug/commander" element={<LazyWrapper><Order /></LazyWrapper>} />
                  <Route path="/r/:slug/menu" element={<LazyWrapper><TenantCommandRedirect /></LazyWrapper>} />
                  <Route path="/r/:slug/a-propos" element={<LazyWrapper><TenantCommandRedirect /></LazyWrapper>} />
                  <Route path="/r/:slug/contact" element={<LazyWrapper><Contact /></LazyWrapper>} />
                  <Route path="/r/:slug/reserver" element={<LazyWrapper><TenantCommandRedirect /></LazyWrapper>} />
                  <Route path="/r/:slug/suivi" element={<LazyWrapper><OrderTracking /></LazyWrapper>} />
                  <Route path="/r/:slug/tracking/:orderId" element={<LazyWrapper><OrderTrackingById /></LazyWrapper>} />

                  {/* Admin Authentication */}
                  <Route
                    path="/admin"
                    element={
                      <AdminHostBoundary>
                        <LazyWrapper>
                          <AdminLogin />
                        </LazyWrapper>
                      </AdminHostBoundary>
                    }
                  />
                  <Route
                    path="/admin/login"
                    element={
                      <AdminHostBoundary>
                        <LazyWrapper>
                          <AdminLogin />
                        </LazyWrapper>
                      </AdminHostBoundary>
                    }
                  />
                  <Route path="/admin/signup" element={<Navigate to="/admin" replace />} />

                  {/* Protected Admin Dashboard */}
                  <Route element={<AdminLayoutWrapper />}>
                    <Route path="/admin/dashboard" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><DashboardPage /></LazyWrapper>} />
                    <Route path="/admin/menu" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><MenuPage /></LazyWrapper>} />
                    <Route path="/admin/menu/add" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><AddMenuPage /></LazyWrapper>} />
                    <Route path="/admin/menu/edit/:menuId" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><EditMenuPage /></LazyWrapper>} />
                    <Route path="/admin/categories" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><CategoriesPage /></LazyWrapper>} />
                    <Route path="/admin/variants" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><VariantsPage /></LazyWrapper>} />
                    <Route path="/admin/orders" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><OrdersPage /></LazyWrapper>} />
                    <Route path="/admin/settings" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><SettingsPage /></LazyWrapper>} />
                    <Route path="/admin/settings/perimetre" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><DineInAreaPage /></LazyWrapper>} />
                    <Route path="/admin/tables" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><TablesPage /></LazyWrapper>} />
                    <Route path="/admin/restaurant" element={<Navigate to="/admin/settings" replace />} />
                    <Route path="/admin/personnalisation" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><ThemeCustomizationPage /></LazyWrapper>} />
                    <Route path="/admin/personnalisation/themes" element={<LazyWrapper fallback={<AdminLayoutSkeleton />}><ClientThemeStorePage /></LazyWrapper>} />
                  </Route>

                  <Route path="*" element={<LazyWrapper><NotFound /></LazyWrapper>} />
                </Routes>
              </TenantProvider>
            </BrowserRouter>
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
