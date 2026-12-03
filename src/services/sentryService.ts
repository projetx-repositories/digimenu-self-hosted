
import { logger } from '@/utils/logger';
import { productionConfig } from '@/config/production';
import { env } from '@/config/env';
import { isDynamicImportError } from '@/utils/lazyWithRecovery';

interface SentryConfig {
  dsn?: string;
  environment: string;
  tracesSampleRate: number;
  replayEnabled?: boolean;
  beforeSend?: (event: SentryEventLike) => SentryEventLike | null;
}

interface SentryEventLike {
  exception?: {
    values?: Array<{
      value?: string;
    }>;
  };
}

export const shouldDropSentryEvent = (event: SentryEventLike): boolean => {
  const message = event.exception?.values?.[0]?.value;

  if (!message) {
    return false;
  }

  if (isDynamicImportError(new Error(message))) {
    return false;
  }

  return message.includes('Network Error') || message.includes('Failed to fetch');
};

class SentryService {
  private isInitialized = false;
  private isProduction = env.isProd;

  async initialize(config: SentryConfig) {
    if (this.isInitialized) {
      logger.warn('Sentry already initialized');
      return;
    }

    try {
      // En production, charger Sentry dynamiquement
      if (this.isProduction && config.dsn) {
        const Sentry = await import('@sentry/react');
        
        Sentry.init({
          dsn: config.dsn,
          environment: config.environment,
          tracesSampleRate: config.tracesSampleRate,
          beforeSend: (event) => {
            const normalizedEvent = event as SentryEventLike;
            if (shouldDropSentryEvent(normalizedEvent)) {
              return null;
            }
            if (!config.beforeSend) {
              return event;
            }

            const transformedEvent = config.beforeSend(normalizedEvent);
            return transformedEvent === null ? null : (transformedEvent as typeof event);
          },
          integrations: [
            Sentry.browserTracingIntegration(),
            ...(config.replayEnabled
              ? [
                  Sentry.replayIntegration({
                    maskAllText: true,
                    blockAllMedia: true,
                  }),
                ]
              : []),
          ],
        });

        this.isInitialized = true;
        logger.info('Sentry initialized successfully');
      } else {
        logger.info('Sentry not initialized', { 
          reason: this.isProduction ? 'No DSN provided' : 'Development mode' 
        });
      }
    } catch (error) {
      logger.error('Failed to initialize Sentry', { error });
    }
  }

  captureError(error: Error, context?: Record<string, unknown>) {
    if (this.isProduction && this.isInitialized) {
      import('@sentry/react').then(({ captureException, withScope }) => {
        withScope((scope) => {
          if (context) {
            Object.entries(context).forEach(([key, value]) => {
              scope.setExtra(key, value);
            });
          }
          captureException(error);
        });
      });
    } else {
      logger.error('Error captured', { error: error.message, context });
    }
  }

  captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info', context?: Record<string, unknown>) {
    if (this.isProduction && this.isInitialized) {
      import('@sentry/react').then(({ captureMessage: sentryCaptureMessage, withScope }) => {
        withScope((scope) => {
          if (context) {
            Object.entries(context).forEach(([key, value]) => {
              scope.setExtra(key, value);
            });
          }
          sentryCaptureMessage(message, level);
        });
      });
    } else {
      logger.info(`Sentry message: ${message}`, { level, context });
    }
  }

  setUser(user: { id: string; email?: string; username?: string }) {
    if (this.isProduction && this.isInitialized) {
      import('@sentry/react').then(({ setUser }) => {
        setUser(user);
      });
    }
  }

  addBreadcrumb(message: string, category: string, data?: Record<string, unknown>) {
    if (this.isProduction && this.isInitialized) {
      import('@sentry/react').then(({ addBreadcrumb }) => {
        addBreadcrumb({
          message,
          category,
          data,
          timestamp: Date.now() / 1000,
        });
      });
    }
  }
}

export const sentryService = new SentryService();

// Configuration utilisant le fichier de config centralisé
export const initializeSentry = () => {
  sentryService.initialize({
    dsn: productionConfig.sentry.dsn,
    environment: productionConfig.sentry.environment,
    tracesSampleRate: productionConfig.sentry.tracesSampleRate,
    replayEnabled: productionConfig.sentry.replayEnabled,
  });
};
