export type AppEdition = "self_hosted";
export type DeploymentMode = "single" | "multi";
export type MediaProvider = "supabase" | "cloudinary" | "custom";
export type PhoneValidationMode = "e164" | "congo_strict";

export interface DigiMenuRuntimeConfig {
  APP_EDITION?: AppEdition | string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_ANON_KEY?: string;
  APP_BASE_URL?: string;
  LANDING_DOMAIN?: string;
  ADMIN_DOMAIN?: string;
  STOREFRONT_DOMAIN?: string;
  BASE_TENANT_DOMAIN?: string;
  DEPLOYMENT_MODE?: DeploymentMode | string;
  DEFAULT_TENANT_SLUG?: string;
  PUBLIC_SIGNUP_ENABLED?: boolean | string;
  MEDIA_PROVIDER?: MediaProvider | string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_UPLOAD_PRESET?: string;
  CUSTOM_MEDIA_UPLOAD_URL?: string;
  CUSTOM_MEDIA_PUBLIC_TOKEN?: string;
  IMGPROXY_TRANSFORM_ENABLED?: boolean | string;
  PHONE_VALIDATION_MODE?: PhoneValidationMode | string;
  PHONE_VALIDATION_REGEX?: string;
  DEFAULT_PHONE_DIAL_CODE?: string;
  SENTRY_DSN?: string;
  SENTRY_REPLAY_ENABLED?: boolean | string;
  ENABLE_SUPABASE_DEBUG_PING?: boolean | string;
}

declare global {
  interface Window {
    __DIGIMENU_RUNTIME_CONFIG__?: DigiMenuRuntimeConfig;
  }
}

export interface ViteEnvLike {
  MODE?: string;
  DEV?: boolean;
  PROD?: boolean;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_APP_BASE_URL?: string;
  VITE_LANDING_DOMAIN?: string;
  VITE_ADMIN_DOMAIN?: string;
  VITE_STOREFRONT_DOMAIN?: string;
  VITE_BASE_TENANT_DOMAIN?: string;
  VITE_DEPLOYMENT_MODE?: string;
  VITE_DEFAULT_TENANT_SLUG?: string;
  VITE_PUBLIC_SIGNUP_ENABLED?: string;
  VITE_MEDIA_PROVIDER?: string;
  VITE_CLOUDINARY_CLOUD_NAME?: string;
  VITE_CLOUDINARY_UPLOAD_PRESET?: string;
  VITE_CUSTOM_MEDIA_UPLOAD_URL?: string;
  VITE_CUSTOM_MEDIA_PUBLIC_TOKEN?: string;
  VITE_IMGPROXY_TRANSFORM_ENABLED?: string;
  VITE_PHONE_VALIDATION_MODE?: string;
  VITE_PHONE_VALIDATION_REGEX?: string;
  VITE_DEFAULT_PHONE_DIAL_CODE?: string;
  VITE_SENTRY_DSN?: string;
  VITE_SENTRY_REPLAY_ENABLED?: string;
  VITE_ENABLE_SUPABASE_DEBUG_PING?: string;
}

const TEST_SUPABASE_URL = "http://127.0.0.1:54321";
const TEST_SUPABASE_ANON_KEY = "test-anon-key";

const normalize = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const normalizeDomain = (value: unknown): string =>
  normalize(value)
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "");

const parseOptionalBoolean = (value: unknown): boolean | undefined => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
    if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  }
  return undefined;
};

const pickString = (runtimeVal: unknown, viteVal: unknown): string => {
  const fromRuntime = normalize(runtimeVal);
  if (fromRuntime) return fromRuntime;
  return normalize(viteVal);
};

export function readWindowRuntimeConfig(): DigiMenuRuntimeConfig {
  if (typeof window !== "undefined" && window.__DIGIMENU_RUNTIME_CONFIG__) {
    return window.__DIGIMENU_RUNTIME_CONFIG__;
  }
  return {};
}

export function resolveRuntimeEnv(
  runtimeConfig: DigiMenuRuntimeConfig = readWindowRuntimeConfig(),
  rawViteEnv: ViteEnvLike = import.meta.env,
  browserOrigin: string = typeof window !== "undefined" && window.location?.origin ? window.location.origin : "",
) {
  const mode = rawViteEnv.MODE || "production";
  const isDev = Boolean(rawViteEnv.DEV);
  const isProd = Boolean(rawViteEnv.PROD);
  const isTest = mode === "test";

  const appEdition: AppEdition = "self_hosted";

  const rawSupabaseUrl = pickString(runtimeConfig.SUPABASE_URL, rawViteEnv.VITE_SUPABASE_URL);
  const resolvedSupabaseUrl =
    rawSupabaseUrl.toLowerCase() === "self" || rawSupabaseUrl === "/"
      ? browserOrigin
      : rawSupabaseUrl;

  const supabasePublishableKey = pickString(
    runtimeConfig.SUPABASE_PUBLISHABLE_KEY,
    rawViteEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
  );
  const supabaseAnonKey = pickString(
    runtimeConfig.SUPABASE_ANON_KEY,
    rawViteEnv.VITE_SUPABASE_ANON_KEY,
  );
  const resolvedClientKey = supabasePublishableKey || supabaseAnonKey;

  const appBaseUrl = pickString(runtimeConfig.APP_BASE_URL, rawViteEnv.VITE_APP_BASE_URL) || browserOrigin;

  const landingDomain = "";
  const adminDomain = normalizeDomain(
    pickString(runtimeConfig.ADMIN_DOMAIN, rawViteEnv.VITE_ADMIN_DOMAIN),
  );
  const storefrontDomain = normalizeDomain(
    pickString(runtimeConfig.STOREFRONT_DOMAIN, rawViteEnv.VITE_STOREFRONT_DOMAIN),
  );
  const baseTenantDomain = "";

  const deploymentMode: DeploymentMode = "single";

  const defaultTenantSlug = pickString(
    runtimeConfig.DEFAULT_TENANT_SLUG,
    rawViteEnv.VITE_DEFAULT_TENANT_SLUG,
  ).toLowerCase();

  const publicSignupEnabled = false;

  const cloudinaryCloudName = pickString(
    runtimeConfig.CLOUDINARY_CLOUD_NAME,
    rawViteEnv.VITE_CLOUDINARY_CLOUD_NAME,
  );
  const cloudinaryUploadPreset = pickString(
    runtimeConfig.CLOUDINARY_UPLOAD_PRESET,
    rawViteEnv.VITE_CLOUDINARY_UPLOAD_PRESET,
  );
  const hasCloudinaryCredentials = Boolean(cloudinaryCloudName && cloudinaryUploadPreset);

  const customMediaUploadUrl = pickString(
    runtimeConfig.CUSTOM_MEDIA_UPLOAD_URL,
    rawViteEnv.VITE_CUSTOM_MEDIA_UPLOAD_URL,
  );
  const customMediaPublicToken = pickString(
    runtimeConfig.CUSTOM_MEDIA_PUBLIC_TOKEN,
    rawViteEnv.VITE_CUSTOM_MEDIA_PUBLIC_TOKEN,
  );

  const rawMediaProvider = pickString(
    runtimeConfig.MEDIA_PROVIDER,
    rawViteEnv.VITE_MEDIA_PROVIDER,
  ).toLowerCase();

  const mediaProvider: MediaProvider =
    rawMediaProvider === "cloudinary"
      ? "cloudinary"
      : rawMediaProvider === "custom" || rawMediaProvider === "custom_http"
        ? "custom"
        : rawMediaProvider === "supabase" || rawMediaProvider === "s3"
          ? "supabase"
          : customMediaUploadUrl
            ? "custom"
            : hasCloudinaryCredentials
              ? "cloudinary"
              : "supabase";

  const imgproxyTransformEnabled =
    parseOptionalBoolean(runtimeConfig.IMGPROXY_TRANSFORM_ENABLED) ??
    parseOptionalBoolean(rawViteEnv.VITE_IMGPROXY_TRANSFORM_ENABLED) ??
    false;

  const rawPhoneMode = pickString(
    runtimeConfig.PHONE_VALIDATION_MODE,
    rawViteEnv.VITE_PHONE_VALIDATION_MODE,
  ).toLowerCase();
  const phoneMode: PhoneValidationMode =
    rawPhoneMode === "congo_strict" ? "congo_strict" : "e164";
  const phoneCustomRegex = pickString(
    runtimeConfig.PHONE_VALIDATION_REGEX,
    rawViteEnv.VITE_PHONE_VALIDATION_REGEX,
  );
  const defaultDialCode =
    pickString(
      runtimeConfig.DEFAULT_PHONE_DIAL_CODE,
      rawViteEnv.VITE_DEFAULT_PHONE_DIAL_CODE,
    ) || "+242";

  const sentryDsn = pickString(runtimeConfig.SENTRY_DSN, rawViteEnv.VITE_SENTRY_DSN);
  const sentryReplayEnabled =
    parseOptionalBoolean(runtimeConfig.SENTRY_REPLAY_ENABLED) ??
    parseOptionalBoolean(rawViteEnv.VITE_SENTRY_REPLAY_ENABLED) ??
    false;
  const supabaseDebugPingEnabled =
    parseOptionalBoolean(runtimeConfig.ENABLE_SUPABASE_DEBUG_PING) ??
    parseOptionalBoolean(rawViteEnv.VITE_ENABLE_SUPABASE_DEBUG_PING) ??
    false;

  return {
    mode,
    isDev,
    isProd,
    isTest,
    appEdition,
    appBaseUrl,
    sentryDsn,
    sentryReplayEnabled,
    domains: {
      landingDomain,
      adminDomain,
      storefrontDomain,
      baseTenantDomain,
    },
    deployment: {
      edition: appEdition,
      mode: deploymentMode,
      defaultTenantSlug,
      publicSignupEnabled,
      landingPageEnabled: false,
    },
    supabase: {
      url: resolvedSupabaseUrl || (isTest ? TEST_SUPABASE_URL : ""),
      publishableKey: resolvedClientKey || (isTest ? TEST_SUPABASE_ANON_KEY : ""),
      anonKey: resolvedClientKey || (isTest ? TEST_SUPABASE_ANON_KEY : ""),
      fromViteEnv: Boolean(resolvedSupabaseUrl && resolvedClientKey),
      fromRuntimeConfig: Boolean(
        normalize(runtimeConfig.SUPABASE_URL) ||
          normalize(runtimeConfig.SUPABASE_PUBLISHABLE_KEY) ||
          normalize(runtimeConfig.SUPABASE_ANON_KEY),
      ),
      keySource: supabasePublishableKey
        ? "publishable"
        : supabaseAnonKey
          ? "anon_fallback"
          : isTest
            ? "test_fallback"
            : "missing",
      enableDebugPing: !isTest && supabaseDebugPingEnabled,
    },
    media: {
      provider: mediaProvider,
      imgproxyTransformEnabled,
      customUploadUrl: customMediaUploadUrl,
      customPublicToken: customMediaPublicToken,
    },
    cloudinary: {
      cloudName: cloudinaryCloudName,
      uploadPreset: cloudinaryUploadPreset,
      enabled: mediaProvider === "cloudinary" && hasCloudinaryCredentials,
    },
    phone: {
      mode: phoneMode,
      customRegex: phoneCustomRegex,
      defaultDialCode,
    },
  } as const;
}
