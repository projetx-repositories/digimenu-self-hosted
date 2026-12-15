import { logger } from "@/utils/logger";
import { env } from "@/config/env";

// Configuration de production - compatible Cloud & Self-Hosted
export const productionConfig = {
  // Sentry Configuration (optionnelle)
  sentry: {
    dsn: env.sentryDsn || undefined,
    environment: env.isProd ? 'production' : 'development',
    tracesSampleRate: env.isProd ? 0.1 : 1.0,
    enabled: env.isProd && !!env.sentryDsn,
    replayEnabled: env.sentryReplayEnabled,
  },

  // Supabase Configuration
  supabase: {
    url: env.supabase.url,
    publishableKey: env.supabase.publishableKey,
    enabled: !!(env.supabase.url && env.supabase.publishableKey),
  },

  // Media Storage Configuration (Supabase Storage par défaut, Cloudinary optionnel)
  media: {
    provider: env.media.provider,
    imgproxyTransformEnabled: env.media.imgproxyTransformEnabled,
  },

  // Cloudinary Configuration (uniquement si provider === 'cloudinary')
  cloudinary: {
    cloudName: env.cloudinary.cloudName || undefined,
    uploadPreset: env.cloudinary.uploadPreset || undefined,
    enabled: env.cloudinary.enabled,
  },

  // Application Configuration
  app: {
    name: 'DigiMenu Admin',
    version: '1.0.0',
    debug: env.isDev,
    baseUrl: env.appBaseUrl || (typeof window !== 'undefined' ? window.location.origin : ''),
    deploymentMode: env.deployment.mode,
    defaultTenantSlug: env.deployment.defaultTenantSlug,
    publicSignupEnabled: env.deployment.publicSignupEnabled,
  },

  // Feature Flags
  features: {
    enableNotifications: true,
    enableRealtime: true,
    enableAnalytics: env.isProd,
    enableErrorReporting: env.isProd && !!env.sentryDsn,
  }
};

// Validation de la configuration en production
export const validateProductionConfig = () => {
  const errors: string[] = [];

  if (env.isProd) {
    if (!productionConfig.supabase.enabled) {
      errors.push(
        'SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) are required via runtime-config.js or VITE_* env vars'
      );
    }

    if (env.media.provider === 'cloudinary' && !productionConfig.cloudinary.enabled) {
      logger.warn("MEDIA_PROVIDER=cloudinary mais identifiants manquants - basculez sur MEDIA_PROVIDER=supabase");
    }

    if (env.media.provider === 'custom' && !env.media.customUploadUrl) {
      logger.warn("MEDIA_PROVIDER=custom mais CUSTOM_MEDIA_UPLOAD_URL est manquant");
    }
  }

  if (errors.length > 0) {
    throw new Error(`Production configuration errors:\n${errors.join('\n')}`);
  }

  return true;
};
