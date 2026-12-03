
import { useEffect } from 'react';
import { logger } from "@/utils/logger";

// Lightweight performance monitoring for production
export function useOptimizedPerformanceMonitoring(componentName: string) {
  useEffect(() => {
    // Only track in development or for specific critical components
    if (process.env.NODE_ENV === 'development') {
      const startTime = performance.now();
      
      return () => {
        const endTime = performance.now();
        const loadTime = endTime - startTime;
        
        // Only log if performance is significantly slow
        if (loadTime > 200) {
          logger.warn("Slow render detected", {
            componentName,
            loadTime: Math.round(loadTime),
          });
        }
      };
    }
  }, [componentName]);
}

// Simplified user action tracking
export function trackUserAction(action: string, details?: Record<string, unknown>) {
  if (process.env.NODE_ENV === 'development') {
    logger.debug(`User action: ${action}`, details);
  }
}
