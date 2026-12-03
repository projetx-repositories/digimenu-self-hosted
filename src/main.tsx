
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { logger } from './utils/logger';
import { monitoring, trackError } from './utils/monitoring';
import { initializeSentry } from './services/sentryService';
import { validateProductionConfig } from './config/production';
import { applySecurityHeaders } from './utils/securityHeaders';
import { env } from './config/env';

// Apply security headers
applySecurityHeaders();

// Valider la configuration en production
try {
  validateProductionConfig();
  logger.info('Production configuration validated successfully');
} catch (error) {
  logger.error('Production configuration validation failed', { error });
  if (env.isProd) {
    throw error; // Bloquer en production si la config est invalide
  }
}

// Initialiser Sentry en premier
initializeSentry();

// Gestion globale des erreurs non capturées avec monitoring avancé
window.addEventListener('error', (event) => {
  const error = new Error(event.message);
  error.stack = event.error?.stack;
  
  trackError(error, {
    filename: event.filename,
    lineno: event.lineno,
    colno: event.colno,
    type: 'uncaught_error'
  });
});

window.addEventListener('unhandledrejection', (event) => {
  const error = event.reason instanceof Error 
    ? event.reason 
    : new Error(String(event.reason));
  
  trackError(error, {
    type: 'unhandled_promise_rejection',
    promise: 'Promise rejected'
  });
});

// Performance monitoring pour l'initialisation
const startTime = performance.now();

// Monitoring des ressources critiques
window.addEventListener('load', () => {
  const loadTime = performance.now() - startTime;
  monitoring.trackPerformance('app.initial_load', loadTime);
  
  logger.info('App fully loaded', { loadTime: Math.round(loadTime) });
});

createRoot(document.getElementById("root")!).render(
  <App />
);

// Log du temps d'initialisation React
const initTime = performance.now() - startTime;
monitoring.trackPerformance('app.react_init', initTime);
logger.info('App initialized', { initTime: Math.round(initTime) });
