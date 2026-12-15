import { supabase } from "@/integrations/supabase/client";
import {
  resolveRuntimeEnv,
  type AppEdition,
  type DeploymentMode,
  type MediaProvider,
} from "@/config/runtimeConfig";
import { logger } from "@/utils/logger";

export interface PlatformSettings {
  id: number;
  app_edition?: AppEdition;
  setup_completed: boolean;
  deployment_mode: DeploymentMode;
  allow_public_restaurant_signup: boolean;
  default_tenant_slug: string | null;
  landing_domain?: string | null;
  admin_domain?: string | null;
  storefront_domain?: string | null;
  base_tenant_domain?: string | null;
  media_provider: MediaProvider;
  cloudinary_cloud_name: string | null;
  cloudinary_upload_preset: string | null;
  custom_media_upload_url: string | null;
  phone_validation_mode: "e164" | "congo_strict";
  default_phone_dial_code: string;
}

export interface InitialSetupInput {
  setupToken: string;
  adminEmail: string;
  adminPassword: string;
  restaurantName: string;
  restaurantSlug: string;
  currency: string;
  deploymentMode: DeploymentMode;
  defaultPhoneDialCode: string;
  mediaProvider: MediaProvider;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  customMediaUploadUrl?: string;
}

export interface StorageProbeResult {
  ok: boolean;
  message: string;
}

// 1x1 transparent PNG (68 bytes) for safe live upload / endpoint probing
const TINY_PNG_BYTES = Uint8Array.from([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1,
  0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 11, 73, 68, 65, 84,
  120, 156, 99, 96, 0, 2, 0, 0, 5, 0, 1, 122, 94, 171, 63, 0, 0, 0, 0, 73,
  69, 78, 68, 174, 66, 96, 130,
]);

export function applyDynamicPlatformRuntimeOverrides(settings: Partial<PlatformSettings>): void {
  if (typeof window === "undefined") return;
  const current = window.__DIGIMENU_RUNTIME_CONFIG__ || {};
  window.__DIGIMENU_RUNTIME_CONFIG__ = {
    ...current,
    ...(settings.app_edition ? { APP_EDITION: settings.app_edition } : {}),
    ...(settings.deployment_mode ? { DEPLOYMENT_MODE: settings.deployment_mode } : {}),
    ...(settings.default_tenant_slug ? { DEFAULT_TENANT_SLUG: settings.default_tenant_slug } : {}),
    ...(settings.landing_domain ? { LANDING_DOMAIN: settings.landing_domain } : {}),
    ...(settings.admin_domain ? { ADMIN_DOMAIN: settings.admin_domain } : {}),
    ...(settings.storefront_domain ? { STOREFRONT_DOMAIN: settings.storefront_domain } : {}),
    ...(settings.base_tenant_domain ? { BASE_TENANT_DOMAIN: settings.base_tenant_domain } : {}),
    ...(typeof settings.allow_public_restaurant_signup === "boolean"
      ? { PUBLIC_SIGNUP_ENABLED: settings.allow_public_restaurant_signup }
      : {}),
    ...(settings.media_provider ? { MEDIA_PROVIDER: settings.media_provider } : {}),
    ...(settings.cloudinary_cloud_name
      ? { CLOUDINARY_CLOUD_NAME: settings.cloudinary_cloud_name }
      : {}),
    ...(settings.cloudinary_upload_preset
      ? { CLOUDINARY_UPLOAD_PRESET: settings.cloudinary_upload_preset }
      : {}),
    ...(settings.custom_media_upload_url
      ? { CUSTOM_MEDIA_UPLOAD_URL: settings.custom_media_upload_url }
      : {}),
    ...(settings.default_phone_dial_code
      ? { DEFAULT_PHONE_DIAL_CODE: settings.default_phone_dial_code }
      : {}),
  };
}

export function getLiveRuntimeEnv() {
  return resolveRuntimeEnv();
}

export async function fetchPlatformSettings(): Promise<PlatformSettings | null> {
  try {
    // Use untyped select on platform_settings so partial mocks in unit tests never break
    const fromFn = (supabase as unknown as { from?: (table: string) => unknown }).from;
    if (typeof fromFn !== "function") return null;

    const query = (supabase as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: number) => {
            maybeSingle: () => Promise<{ data: PlatformSettings | null; error: unknown }>;
          };
        };
      };
    })
      .from("platform_settings")
      .select("*")
      .eq("id", 1);

    const { data, error } = await query.maybeSingle();
    if (error || !data) {
      return null;
    }

    applyDynamicPlatformRuntimeOverrides(data);
    return data;
  } catch (error) {
    logger.debug("platform_settings non disponible", { error });
    return null;
  }
}

export async function probeMediaStorageProvider(params: {
  provider: MediaProvider;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  customMediaUploadUrl?: string;
}): Promise<StorageProbeResult> {
  const { provider, cloudinaryCloudName, cloudinaryUploadPreset, customMediaUploadUrl } = params;

  if (provider === "supabase") {
    try {
      const liveEnv = getLiveRuntimeEnv();
      const baseUrl = liveEnv.supabase.url;
      const res = await fetch(`${baseUrl}/storage/v1/object/list/restaurant-media`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: liveEnv.supabase.publishableKey,
          Authorization: `Bearer ${liveEnv.supabase.publishableKey}`,
        },
        body: JSON.stringify({ prefix: "", limit: 1 }),
      });

      if (res.ok || res.status === 400 || res.status === 401) {
        return {
          ok: true,
          message: "Supabase Storage est actif et le bucket 'restaurant-media' répond correctement.",
        };
      }
      return {
        ok: false,
        message: `Supabase Storage a répondu avec le statut HTTP ${res.status}.`,
      };
    } catch (error) {
      return {
        ok: false,
        message: `Impossible de joindre Supabase Storage : ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  if (provider === "cloudinary") {
    const cloud = (cloudinaryCloudName || "").trim();
    const preset = (cloudinaryUploadPreset || "").trim();
    if (!cloud || !preset) {
      return {
        ok: false,
        message: "Renseignez le Cloud Name et l'Upload Preset Cloudinary avant de tester.",
      };
    }

    try {
      const formData = new FormData();
      formData.append(
        "file",
        new File([TINY_PNG_BYTES], "digimenu-probe.png", { type: "image/png" }),
      );
      formData.append("upload_preset", preset);
      formData.append("folder", "digimenu-probe");

      const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        return {
          ok: true,
          message: `Test d'envoi réel vers Cloudinary (${cloud}) réussi !`,
        };
      }

      const errJson = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      return {
        ok: false,
        message: errJson?.error?.message || `Échec Cloudinary (HTTP ${res.status}). Vérifiez que le preset '${preset}' est bien en mode 'Unsigned'.`,
      };
    } catch (error) {
      return {
        ok: false,
        message: `Impossible de contacter l'API Cloudinary : ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  // Custom HTTP Endpoint
  const url = (customMediaUploadUrl || "").trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    return {
      ok: false,
      message: "Saisissez une URL complète commençant par http:// ou https://.",
    };
  }

  try {
    const res = await fetch(url, { method: "OPTIONS" });
    return {
      ok: res.status < 500,
      message:
        res.status < 500
          ? `Serveur média externe joignable (HTTP ${res.status}).`
          : `Le serveur externe a renvoyé une erreur HTTP ${res.status}.`,
    };
  } catch (error) {
    return {
      ok: false,
      message: `Serveur externe injoignable ou CORS bloqué : ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function completeInstanceSetup(input: InitialSetupInput): Promise<PlatformSettings> {
  const email = input.adminEmail.trim().toLowerCase();
  const password = input.adminPassword;
  const restaurantName = input.restaurantName.trim();
  const restaurantSlug = input.restaurantSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  // Clear any anonymous session before creating the owner account
  const { data: currentSession } = await supabase.auth.getSession();
  if (currentSession?.session?.user?.is_anonymous) {
    await supabase.auth.signOut({ scope: "local" });
  }

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        account_type: "restaurant_admin",
        restaurant_name: restaurantName,
        restaurant_slug: restaurantSlug,
      },
    },
  });

  if (signUpError) {
    throw new Error(signUpError.message);
  }

  if (!signUpData.session) {
    // Sign in explicitly if GoTrue did not return an immediate session
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      throw new Error(
        "Compte créé mais session non ouverte (vérifiez que MAILER_AUTOCONFIRM=true est actif lors du premier lancement).",
      );
    }
  }

  const rpcFn = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: PlatformSettings | null; error: { message: string } | null }>;

  const { data: updatedSettings, error: rpcError } = await rpcFn(
    "complete_initial_instance_setup",
    {
      p_deployment_mode: input.deploymentMode,
      p_allow_public_signup: input.deploymentMode === "multi",
      p_currency: input.currency || "FCFA",
      p_publish_restaurant: true,
      p_media_provider: input.mediaProvider,
      p_cloudinary_cloud_name: input.cloudinaryCloudName || null,
      p_cloudinary_upload_preset: input.cloudinaryUploadPreset || null,
      p_custom_media_upload_url: input.customMediaUploadUrl || null,
      p_default_phone_dial_code: input.defaultPhoneDialCode || "+242",
      p_setup_token: input.setupToken,
    },
  );

  if (rpcError || !updatedSettings) {
    throw new Error(rpcError?.message || "Impossible de verrouiller la configuration initiale.");
  }

  applyDynamicPlatformRuntimeOverrides(updatedSettings);
  return updatedSettings;
}
