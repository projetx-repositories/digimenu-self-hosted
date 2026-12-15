import { supabase } from "@/integrations/supabase/client";
import { resolveRuntimeEnv } from "@/config/runtimeConfig";
import { logger } from "@/utils/logger";

export const RESTAURANT_MEDIA_BUCKET = "restaurant-media";

export const ALLOWED_MEDIA_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export interface UploadMediaOptions {
  file: File;
  restaurantId?: string | null;
  folder?: "menu" | "branding";
  maxFileSize?: number;
}

export interface MediaTransformOptions {
  width?: number;
  height?: number;
  quality?: number;
  resize?: "cover" | "contain" | "fill";
}

function generateRandomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function validateMediaFile(
  file: File,
  maxFileSize: number = 5 * 1024 * 1024,
): void {
  if (!file) {
    throw new Error("Aucun fichier sélectionné.");
  }

  if (file.size <= 0) {
    throw new Error("Le fichier sélectionné est vide.");
  }

  if (file.size > maxFileSize) {
    const maxMb = Math.round((maxFileSize / (1024 * 1024)) * 10) / 10;
    throw new Error(`Le fichier dépasse la taille maximale autorisée (${maxMb} Mo).`);
  }

  if (
    !ALLOWED_MEDIA_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_MEDIA_MIME_TYPES)[number],
    )
  ) {
    throw new Error("Format non supporté. Utilisez JPG, PNG, WEBP ou AVIF.");
  }
}

async function resolveTargetRestaurantId(explicitId?: string | null): Promise<string> {
  if (explicitId && explicitId.trim()) {
    return explicitId.trim();
  }

  const { data, error } = await supabase.rpc("get_my_restaurant");
  if (error) {
    logger.error("Impossible de résoudre le restaurant courant pour l'upload", { error });
    throw new Error("Impossible d'identifier votre établissement pour téléverser l'image.");
  }

  if (
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    "id" in data &&
    typeof (data as { id?: unknown }).id === "string"
  ) {
    return (data as { id: string }).id;
  }

  throw new Error("Aucun établissement actif associé à votre session.");
}

async function uploadToSupabaseStorage(
  file: File,
  resolvedRestaurantId: string,
  folder: "menu" | "branding",
): Promise<string> {
  const ext = EXTENSION_BY_MIME[file.type] || "jpg";
  const storagePath = `${resolvedRestaurantId}/${folder}/${Date.now()}-${generateRandomId()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(RESTAURANT_MEDIA_BUCKET)
    .upload(storagePath, file, {
      cacheControl: "31536000",
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    logger.error("Échec upload Supabase Storage", { uploadError, storagePath });
    throw new Error(uploadError.message || "Échec de l'envoi de l'image vers le serveur.");
  }

  const { data } = supabase.storage
    .from(RESTAURANT_MEDIA_BUCKET)
    .getPublicUrl(storagePath);

  if (!data?.publicUrl) {
    throw new Error("URL publique indisponible après le téléversement.");
  }

  return data.publicUrl;
}

/**
 * Uploads media to a custom external HTTP/CDN endpoint (MEDIA_PROVIDER=custom).
 * Expects JSON response with `{ url }`, `{ publicUrl }`, or `{ data: { url } }`.
 */
export async function uploadToCustomHttpEndpoint(
  file: File,
  resolvedRestaurantId: string,
  folder: "menu" | "branding",
  endpointUrl: string = resolveRuntimeEnv().media.customUploadUrl,
  publicToken: string = resolveRuntimeEnv().media.customPublicToken,
): Promise<string> {
  if (!endpointUrl) {
    throw new Error("CUSTOM_MEDIA_UPLOAD_URL non configuré pour le fournisseur de médias personnalisé.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("restaurantId", resolvedRestaurantId);
  formData.append("folder", folder);

  const headers: Record<string, string> = {};
  if (publicToken) {
    headers["X-Upload-Token"] = publicToken;
  }

  try {
    const sessionResult = await supabase.auth?.getSession?.();
    const accessToken = sessionResult?.data?.session?.access_token;
    if (accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`;
    }
  } catch {
    // Proceed without Supabase bearer token if auth session lookup is mocked or unavailable
  }

  const response = await fetch(endpointUrl, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Le serveur de médias externe a répondu avec le code HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as {
    url?: string;
    publicUrl?: string;
    secure_url?: string;
    data?: { url?: string; publicUrl?: string };
  };

  const resolvedUrl =
    payload?.url ||
    payload?.publicUrl ||
    payload?.secure_url ||
    payload?.data?.url ||
    payload?.data?.publicUrl;

  if (!resolvedUrl || typeof resolvedUrl !== "string") {
    throw new Error("Réponse invalide du serveur de médias externe (champ 'url' manquant).");
  }

  return resolvedUrl;
}

export async function uploadRestaurantMedia({
  file,
  restaurantId,
  folder = "menu",
  maxFileSize = 5 * 1024 * 1024,
}: UploadMediaOptions): Promise<string> {
  validateMediaFile(file, maxFileSize);

  const resolvedRestaurantId = await resolveTargetRestaurantId(restaurantId);

  const liveEnv = resolveRuntimeEnv();
  if (String(liveEnv.appEdition) === 'saas' && liveEnv.media.provider === 'cloudinary') {
    const body = new FormData();
    body.set('file', file);
    body.set('restaurantId', resolvedRestaurantId);
    body.set('folder', folder);
    const { data, error } = await supabase.functions.invoke('cloudinary-media', { body });
    if (error || !data?.url) throw new Error("Impossible d'envoyer l'image. Réessayez.");
    return data.url;
  }
  if (liveEnv.media.provider === "custom") {
    return uploadToCustomHttpEndpoint(file, resolvedRestaurantId, folder);
  }

  // Covers both Supabase local filesystem storage AND Supabase S3-compatible storage (AWS S3, R2, MinIO, Scaleway, etc.)
  return uploadToSupabaseStorage(file, resolvedRestaurantId, folder);
}

async function removeUnreferencedSupabaseMedia(restaurantId: string, imageUrl: string): Promise<void> {
  const env = resolveRuntimeEnv();
  if (!env.supabase.url) return;

  const marker = `/storage/v1/object/public/${RESTAURANT_MEDIA_BUCKET}/`;
  let parsed: URL;
  try { parsed = new URL(imageUrl); } catch { return; }
  if (parsed.origin !== new URL(env.supabase.url).origin || !parsed.pathname.includes(marker)) return;
  const rawPath = parsed.pathname.slice(parsed.pathname.indexOf(marker) + marker.length);
  let path: string;
  try { path = rawPath.split('/').map(decodeURIComponent).join('/'); } catch { return; }
  const segments = path.split('/');
  if (segments[0] !== restaurantId || !['menu', 'branding'].includes(segments[1] || '') || segments.some(part => !part || part === '.' || part === '..' || part.includes('\\'))) return;

  const menuReference = await supabase.from('menu_items').select('id').eq('image_url', imageUrl).eq('restaurant_id', restaurantId).limit(1).maybeSingle();
  if (menuReference.error) throw menuReference.error;
  if (menuReference.data) return;

  const variantReference = await supabase.from('variants').select('id').eq('image_url', imageUrl).eq('restaurant_id', restaurantId).limit(1).maybeSingle();
  if (variantReference.error) throw variantReference.error;
  if (variantReference.data) return;

  const logoReference = await supabase.from('restaurants').select('id').eq('logo_url', imageUrl).eq('id', restaurantId).limit(1).maybeSingle();
  if (logoReference.error) throw logoReference.error;
  if (logoReference.data) return;

  const { error } = await supabase.storage.from(RESTAURANT_MEDIA_BUCKET).remove([path]);
  if (error) throw error;
}

/** Best-effort cleanup. SaaS retries in its worker; self-hosted deletes through Storage RLS. */
export async function requestMediaCleanup(restaurantId?: string | null, previousImageUrl?: string | null): Promise<void> {
  const env = resolveRuntimeEnv();
  try {
    if (String(env.appEdition) === 'saas' && env.media.provider === 'cloudinary') {
      const target = await resolveTargetRestaurantId(restaurantId);
      const { error } = await supabase.functions.invoke('cloudinary-media', { body: { restaurantId: target } });
      if (error) logger.warn('Nettoyage des images en attente', { error });
      return;
    }
    if (env.appEdition === 'self_hosted' && env.media.provider === 'supabase' && restaurantId && previousImageUrl) {
      await removeUnreferencedSupabaseMedia(restaurantId, previousImageUrl);
    }
  } catch (error) { logger.warn('Nettoyage des images en attente', { error }); }
}

/**
 * Rewrites a Supabase Storage `/object/public/` URL into an ImgProxy
 * `/render/image/public/` URL when `IMGPROXY_TRANSFORM_ENABLED=true`.
 */
export function getOptimizedMediaUrl(
  url: string,
  options: MediaTransformOptions = {},
): string {
  if (!url || !resolveRuntimeEnv().media.imgproxyTransformEnabled) {
    return url;
  }

  const marker = "/storage/v1/object/public/";
  const idx = url.indexOf(marker);
  if (idx === -1) {
    return url;
  }

  const transformedBase =
    url.slice(0, idx) +
    "/storage/v1/render/image/public/" +
    url.slice(idx + marker.length);

  const params = new URLSearchParams();
  if (options.width) params.set("width", String(options.width));
  if (options.height) params.set("height", String(options.height));
  if (options.quality) params.set("quality", String(options.quality));
  if (options.resize) params.set("resize", options.resize);

  const query = params.toString();
  return query ? `${transformedBase}?${query}` : transformedBase;
}
