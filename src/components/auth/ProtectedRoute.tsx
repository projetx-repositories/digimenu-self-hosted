
import React, { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { logger } from "@/utils/logger";
import LoadingFallback from "@/components/LoadingFallback";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user, session, isLoading, isAdmin, isAdminLoading, enableAdminSecurity, disableAdminSecurity } = useAuth();
  const location = useLocation();

  // Activer la sécurité admin pour toutes les routes admin
  useEffect(() => {
    if (user && isAdmin && location.pathname.startsWith('/admin')) {
      enableAdminSecurity();
    } else {
      disableAdminSecurity();
    }

    // Nettoyer à la sortie du composant
    return () => {
      if (location.pathname.startsWith('/admin')) {
        disableAdminSecurity();
      }
    };
  }, [user, isAdmin, location.pathname, enableAdminSecurity, disableAdminSecurity]);

  // Keep an already authorized admin on-screen during a silent token or
  // membership refresh. A first check (or a user change) still blocks access.
  if (isLoading || (isAdminLoading && !isAdmin)) {
    return <LoadingFallback message="Vérification de l'accès administrateur..." />;
  }

  if (!user || !session || user.is_anonymous || !user.email || !isAdmin) {
    if (user && !isAdmin) {
      logger.warn("Tentative d'accès admin par un utilisateur non autorisé bloquée", {
        userId: user.id,
        path: location.pathname,
      });
    }
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
