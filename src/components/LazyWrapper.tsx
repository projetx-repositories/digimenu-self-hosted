
import React, { Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import LoadingFallback from './LoadingFallback';
import ErrorBoundary from './ErrorBoundary';
import RouteProblemScreen from './errors/RouteProblemScreen';
import { useTenant } from '@/contexts/TenantContext';
import { resolveClientThemeStyleTokens, toClientThemeCssVariables } from '@/features/client-theme/styleTokens';

interface LazyWrapperProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  errorFallback?: React.ReactNode;
}

const LazyWrapper: React.FC<LazyWrapperProps> = ({ 
  children, 
  fallback,
  errorFallback 
}) => {
  const location = useLocation();
  const tenant = useTenant();
  const resetKey = `${location.pathname}${location.search}${location.hash}`;
  const tenantPath = location.pathname.match(/^\/r\/[^/]+/)?.[0];
  const audience = tenantPath ? 'client' : location.pathname === '/admin' || location.pathname.startsWith('/admin/') ? 'admin' : 'public';
  const routeErrorFallback = errorFallback ?? (
    <RouteProblemScreen
      audience={audience}
      kind="error"
      returnHref={tenantPath ? `${tenantPath}/commander` : audience === 'admin' ? '/admin/dashboard' : '/'}
      returnLabel={tenantPath ? 'Retour à la carte' : audience === 'admin' ? 'Retour à l’administration' : 'Accueil DigiMenu'}
      restaurantName={tenant.restaurant?.name}
      restaurantLogoUrl={tenant.restaurant?.logo_url}
      clientStyle={tenantPath ? toClientThemeCssVariables(resolveClientThemeStyleTokens(tenant.clientTheme, tenant.theme, tenant.expressTheme)) : undefined}
    />
  );

  return (
    <ErrorBoundary fallback={routeErrorFallback} resetKey={resetKey}>
      <Suspense fallback={fallback || <LoadingFallback />}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
};

export default LazyWrapper;
