
import React, { Component, ErrorInfo, ReactNode } from "react";
import { logger } from "@/utils/logger";
import { env } from "@/config/env";
import { sentryService } from "@/services/sentryService";
import RouteProblemScreen from "@/components/errors/RouteProblemScreen";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  resetKey?: string;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    sentryService.captureError(error, {
      componentStack: errorInfo.componentStack,
      url: typeof window !== "undefined" ? window.location.href : "unknown",
    });

    // Log structuré pour le monitoring avec protection mobile
    try {
      logger.error("Application Error Boundary triggered", {
        error: {
          message: error.message,
          stack: error.stack,
          name: error.name,
        },
        errorInfo: {
          componentStack: errorInfo.componentStack,
        },
        timestamp: new Date().toISOString(),
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
        url: typeof window !== 'undefined' ? window.location.href : 'unknown',
        deviceInfo: {
          isMobile: typeof window !== 'undefined' && window.innerWidth < 768,
          screenWidth: typeof window !== 'undefined' ? window.innerWidth : 0,
          screenHeight: typeof window !== 'undefined' ? window.innerHeight : 0
        }
      });
    } catch (logError) {
      // Fallback si même le logging échoue
      logger.error("Error logging failed in ErrorBoundary", { logError });
      logger.error("Original error in ErrorBoundary", {
        error: {
          message: error.message,
          stack: error.stack,
          name: error.name,
        },
      });
    }

    this.setState({ errorInfo });
  }

  public componentDidUpdate(previousProps: Props) {
    if (
      this.state.hasError &&
      previousProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, error: undefined, errorInfo: undefined });
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const restaurantPath = window.location.pathname.match(/^\/r\/[^/]+/)?.[0];
      const isAdminPath = window.location.pathname === "/admin" || window.location.pathname.startsWith("/admin/");
      if (restaurantPath || isAdminPath) {
        const audience = restaurantPath ? "client" : "admin";
        const technicalDetails = env.isDev && this.state.error && audience === "admin" ? (
          <details className="rounded-md bg-[#F5F5F4] p-4 text-xs text-[#625F5D]">
            <summary className="cursor-pointer font-medium">Détails techniques (dev)</summary>
            <div className="mt-3 font-mono">
              <p className="font-medium">Erreur :</p>
              <p className="mb-2 break-words">{this.state.error.message}</p>
              {this.state.error.stack ? <pre className="whitespace-pre-wrap text-xs">{this.state.error.stack}</pre> : null}
            </div>
          </details>
        ) : undefined;

        return (
          <RouteProblemScreen
            audience={audience}
            kind="error"
            returnHref={restaurantPath ? `${restaurantPath}/commander` : "/admin/dashboard"}
            returnLabel={restaurantPath ? "Retour à la carte" : "Retour à l’administration"}
            technicalDetails={technicalDetails}
          />
        );
      }

      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="text-center max-w-md mx-auto">
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="text-2xl">💥</span>
            </div>
            
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              {restaurantPath ? "Page indisponible" : "Oups ! Une erreur s'est produite"}
            </h1>
            
            <p className="text-gray-600 mb-6">
              {restaurantPath ? "Rechargez la page ou revenez au menu." : "Rechargez la page pour réessayer. Si le problème persiste, retournez à l'accueil."}
            </p>

            <div className="space-y-3">
              <button 
                onClick={this.handleReload}
                className="w-full bg-sapidite-orange hover:bg-sapidite-terracotta text-white px-6 py-3 rounded-lg font-medium transition-colors"
              >
                Recharger la page
              </button>
              
              <button 
                onClick={() => { window.location.href = restaurantPath ?? "/"; }}
                className="w-full bg-gray-200 hover:bg-gray-300 text-gray-800 px-6 py-3 rounded-lg font-medium transition-colors"
              >
                {restaurantPath ? "Retour au menu" : "Retour à l'accueil"}
              </button>
            </div>

            {!restaurantPath && env.isDev && this.state.error && (
              <div className="mt-6 text-left">
                <details className="text-xs text-gray-500 bg-gray-100 rounded-lg p-4">
                  <summary className="font-medium cursor-pointer">Détails techniques (dev)</summary>
                  <div className="mt-2 font-mono">
                    <p className="font-medium">Erreur:</p>
                    <p className="break-words mb-2">{this.state.error.message}</p>
                    {this.state.error.stack && (
                      <>
                        <p className="font-medium">Stack:</p>
                        <pre className="whitespace-pre-wrap text-xs">{this.state.error.stack}</pre>
                      </>
                    )}
                  </div>
                </details>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
