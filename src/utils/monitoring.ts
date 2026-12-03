
import { logger } from './logger';
import { env } from '@/config/env';

interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

interface ErrorReport {
  message: string;
  stack?: string;
  context?: Record<string, unknown>;
  timestamp: number;
  url: string;
  userAgent: string;
}

interface BusinessMetric {
  name: string;
  value: number;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

class MonitoringService {
  private performanceMetrics: PerformanceMetric[] = [];
  private errorReports: ErrorReport[] = [];
  private businessMetrics: BusinessMetric[] = [];
  private isProduction = env.isProd;

  // Métriques de performance
  trackPerformance(name: string, value: number, metadata?: Record<string, unknown>) {
    const metric: PerformanceMetric = {
      name,
      value,
      timestamp: Date.now(),
      metadata
    };

    this.performanceMetrics.push(metric);
    
    // Garder seulement les 100 dernières métriques
    if (this.performanceMetrics.length > 100) {
      this.performanceMetrics.shift();
    }

    // Log les métriques lentes
    if (value > 1000) { // Plus de 1 seconde
      logger.warn(`Slow performance detected: ${name}`, { value, metadata });
    }

    // En production, préparer pour l'envoi vers un service externe
    if (this.isProduction) {
      this.sendMetricToExternalService(metric);
    }
  }

  // Métriques business (nouvelles)
  trackBusiness(name: string, value: number, metadata?: Record<string, unknown>) {
    const metric: BusinessMetric = {
      name,
      value,
      timestamp: Date.now(),
      metadata
    };

    this.businessMetrics.push(metric);
    
    // Garder seulement les 200 dernières métriques business
    if (this.businessMetrics.length > 200) {
      this.businessMetrics.shift();
    }

    logger.info(`Business metric: ${name}`, { value, metadata });
  }

  // Suivi des erreurs
  trackError(error: Error, context?: Record<string, unknown>) {
    const errorReport: ErrorReport = {
      message: error.message,
      stack: error.stack,
      context,
      timestamp: Date.now(),
      url: window.location.href,
      userAgent: navigator.userAgent
    };

    this.errorReports.push(errorReport);
    
    // Garder seulement les 50 dernières erreurs
    if (this.errorReports.length > 50) {
      this.errorReports.shift();
    }

    logger.error('Error tracked', errorReport);

    // En production, envoyer vers un service externe
    if (this.isProduction) {
      this.sendErrorToExternalService(errorReport);
    }
  }

  // Métriques de l'utilisateur
  trackUserAction(action: string, details?: Record<string, unknown>) {
    logger.info(`User action: ${action}`, details);
    
    // Tracker aussi comme métrique business
    this.trackBusiness(`user.${action}`, 1, details);
    
    if (this.isProduction) {
      // Prêt pour l'intégration avec Google Analytics, Mixpanel, etc.
      this.sendUserActionToAnalytics(action, details);
    }
  }

  // Métriques de conversion et business
  trackOrderCreated(orderValue: number, metadata?: Record<string, unknown>) {
    this.trackBusiness('order.created', 1, { ...metadata, value: orderValue });
    this.trackBusiness('revenue.total', orderValue, metadata);
  }

  trackOrderStatusChange(from: string, to: string, metadata?: Record<string, unknown>) {
    this.trackBusiness(`order.status.${from}_to_${to}`, 1, metadata);
  }

  trackMenuItemView(itemId: string, metadata?: Record<string, unknown>) {
    this.trackBusiness('menu.item.view', 1, { ...metadata, itemId });
  }

  trackCartEvent(event: 'add' | 'remove' | 'clear', metadata?: Record<string, unknown>) {
    this.trackBusiness(`cart.${event}`, 1, metadata);
  }

  // Métriques de performance Web Vitals
  trackWebVitals() {
    if (typeof window !== 'undefined' && 'performance' in window) {
      // Largest Contentful Paint (LCP)
      new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          this.trackPerformance('LCP', entry.startTime, {
            element: (entry as PerformanceEntry & { element?: Element }).element
          });
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true } as PerformanceObserverInit);

      // First Input Delay (FID)
      new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          const e = entry as PerformanceEntry & { processingStart?: number; name?: string };
          const fid = (e.processingStart ?? e.startTime) - e.startTime;
          this.trackPerformance('FID', fid, {
            eventType: e.name
          });
        }
      }).observe({ type: 'first-input', buffered: true } as PerformanceObserverInit);

      // Cumulative Layout Shift (CLS)
      new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          const e = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
          if (!e.hadRecentInput && typeof e.value === 'number') {
            this.trackPerformance('CLS', e.value);
          }
        }
      }).observe({ type: 'layout-shift', buffered: true } as PerformanceObserverInit);
    }
  }

  // Prêt pour l'intégration avec des services externes
  private sendMetricToExternalService(metric: PerformanceMetric) {
    // TODO: Implémenter l'envoi vers Datadog, New Relic, etc.
    logger.debug('Metric ready for external service', metric);
  }

  private sendErrorToExternalService(errorReport: ErrorReport) {
    // TODO: Implémenter l'envoi vers Sentry, Bugsnag, etc.
    logger.debug('Error ready for external service', errorReport);
  }

  private sendUserActionToAnalytics(action: string, details?: Record<string, unknown>) {
    // TODO: Implémenter l'envoi vers Google Analytics, Mixpanel, etc.
    logger.debug('User action ready for analytics', { action, details });
  }

  // Obtenir les métriques pour le dashboard admin
  getPerformanceReport() {
    return {
      performance: this.performanceMetrics.slice(-20), // 20 dernières métriques
      business: this.businessMetrics.slice(-50), // 50 dernières métriques business
      errors: this.errorReports.slice(-10), // 10 dernières erreurs
      averageResponseTime: this.calculateAverageResponseTime(),
      errorRate: this.calculateErrorRate(),
      conversionMetrics: this.getConversionMetrics(),
    };
  }

  private calculateAverageResponseTime(): number {
    const responseTimeMetrics = this.performanceMetrics
      .filter(m => m.name.includes('response') || m.name.includes('load'))
      .slice(-10);
    
    if (responseTimeMetrics.length === 0) return 0;
    
    const total = responseTimeMetrics.reduce((sum, metric) => sum + metric.value, 0);
    return Math.round(total / responseTimeMetrics.length);
  }

  private calculateErrorRate(): number {
    const totalActions = this.performanceMetrics.length;
    const totalErrors = this.errorReports.length;
    
    if (totalActions === 0) return 0;
    
    return Math.round((totalErrors / totalActions) * 100 * 100) / 100; // 2 décimales
  }

  private getConversionMetrics() {
    const orders = this.businessMetrics.filter(m => m.name === 'order.created');
    const cartAdds = this.businessMetrics.filter(m => m.name === 'cart.add');
    
    return {
      totalOrders: orders.length,
      totalCartAdds: cartAdds.length,
      conversionRate: cartAdds.length > 0 ? Math.round((orders.length / cartAdds.length) * 100) : 0,
      averageOrderValue: orders.length > 0 
        ? Math.round(orders.reduce((sum, o) => sum + (typeof o.metadata?.value === 'number' ? o.metadata.value : 0), 0) / orders.length)
        : 0
    };
  }
}

export const monitoring = new MonitoringService();

// Helper pour le tracking facile
export const trackPerformance = monitoring.trackPerformance.bind(monitoring);
export const trackError = monitoring.trackError.bind(monitoring);
export const trackUserAction = monitoring.trackUserAction.bind(monitoring);
export const trackBusiness = monitoring.trackBusiness.bind(monitoring);

// Nouveaux helpers pour les métriques business
export const trackOrder = monitoring.trackOrderCreated.bind(monitoring);
export const trackOrderStatus = monitoring.trackOrderStatusChange.bind(monitoring);
export const trackMenuItem = monitoring.trackMenuItemView.bind(monitoring);
export const trackCart = monitoring.trackCartEvent.bind(monitoring);

// Initialiser le tracking des Web Vitals
if (typeof window !== 'undefined') {
  monitoring.trackWebVitals();
}
