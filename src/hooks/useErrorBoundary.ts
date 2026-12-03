
import { useCallback } from 'react';
import { sentryService } from '@/services/sentryService';
import { logger } from '@/utils/logger';

export function useErrorBoundary() {
  const captureError = useCallback((error: Error, errorInfo?: { componentStack?: string }) => {
    // Log local
    logger.error('Component error caught', { error, errorInfo });
    
    // Envoyer à Sentry en production
    sentryService.captureError(error, {
      componentStack: errorInfo?.componentStack,
      errorBoundary: true
    });
  }, []);

  const captureException = useCallback((error: Error, context?: Record<string, unknown>) => {
    logger.error('Exception captured', { error, context });
    sentryService.captureError(error, context);
  }, []);

  return {
    captureError,
    captureException
  };
}
