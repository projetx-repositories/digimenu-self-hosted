
import { useEffect } from 'react';
import { logger } from '@/utils/logger';
import { monitoring } from '@/utils/monitoring';

interface PerformanceMetrics {
  componentName: string;
  loadTime: number;
  timestamp: number;
}

export function usePerformanceMonitoring(componentName: string) {
  useEffect(() => {
    const startTime = performance.now();
    
    return () => {
      const endTime = performance.now();
      const loadTime = endTime - startTime;
      
      // Utiliser le nouveau service de monitoring
      monitoring.trackPerformance(`component.${componentName}.render`, loadTime, {
        componentName
      });
      
      // Log seulement si le temps de rendu est anormalement long
      if (loadTime > 100) {
        logger.warn(`Slow component render detected`, {
          componentName,
          loadTime: Math.round(loadTime),
          timestamp: Date.now(),
        });
      }
    };
  }, [componentName]);
}

export function trackUserAction(action: string, details?: Record<string, unknown>) {
  monitoring.trackUserAction(action, details);
}

export function trackError(error: Error, context?: Record<string, unknown>) {
  monitoring.trackError(error, context);
}
