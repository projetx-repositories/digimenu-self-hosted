
import { env } from "@/config/env";

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface Logger {
  debug: (message: string, data?: unknown) => void;
  info: (message: string, data?: unknown) => void;
  warn: (message: string, data?: unknown) => void;
  error: (message: string, data?: unknown) => void;
}

class ProductionLogger implements Logger {
  private isProduction = env.isProd;
  private isDevelopment = env.isDev;
  private isTest = env.isTest;

  private formatMessage(level: LogLevel, message: string, data?: unknown): string {
    const timestamp = new Date().toISOString();
    const prefix = this.getLogPrefix(level);
    const baseMessage = `${prefix} [${timestamp}] ${message}`;
    
    if (data && typeof data === 'object' && Object.keys(data as Record<string, unknown>).length > 0) {
      return `${baseMessage} ${JSON.stringify(data)}`;
    }
    
    return baseMessage;
  }

  private getLogPrefix(level: LogLevel): string {
    switch (level) {
      case 'debug': return '🐛 [DEBUG]';
      case 'info': return 'ℹ️ [INFO]';
      case 'warn': return '⚠️ [WARN]';
      case 'error': return '❌ [ERROR]';
      default: return '[LOG]';
    }
  }

  debug(message: string, data?: unknown): void {
    if (this.isTest) {
      return;
    }

    if (this.isDevelopment) {
      if (data) {
        console.log(this.formatMessage('debug', message), data);
      } else {
        console.log(this.formatMessage('debug', message));
      }
    }
  }

  info(message: string, data?: unknown): void {
    if (this.isTest) {
      return;
    }

    if (!this.isProduction) {
      if (data) {
        console.info(this.formatMessage('info', message), data);
      } else {
        console.info(this.formatMessage('info', message));
      }
    }
  }

  warn(message: string, data?: unknown): void {
    if (this.isTest) {
      return;
    }

    if (data) {
      console.warn(this.formatMessage('warn', message), data);
    } else {
      console.warn(this.formatMessage('warn', message));
    }
  }

  error(message: string, data?: unknown): void {
    if (this.isTest) {
      return;
    }

    if (data) {
      console.error(this.formatMessage('error', message), data);
    } else {
      console.error(this.formatMessage('error', message));
    }
    
    // En production, préparer pour l'intégration avec un service de monitoring
    if (this.isProduction) {
      this.reportError(message, data);
    }
  }

  private reportError(message: string, data?: unknown): void {
    // Prêt pour l'intégration Sentry ou autre service de monitoring
    // TODO: Configurer Sentry dans les variables d'environnement Supabase
    try {
      // Structure pour monitoring externe
      const errorReport = {
        message,
        data,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        url: window.location.href,
        stack: new Error().stack
      };
      
      // Pour l'instant, garde en console pour les erreurs critiques
      console.error('Critical error report:', errorReport);
    } catch (reportingError) {
      console.error('Failed to report error:', reportingError);
    }
  }
}

export const logger = new ProductionLogger();

// Helper pour remplacer les console.log existants
export const devLog = (message: string, data?: unknown): void => {
  logger.debug(message, data);
};
