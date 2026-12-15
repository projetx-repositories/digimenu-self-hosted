import { resolveRuntimeEnv, type AppEdition } from "./runtimeConfig";

export type HostSurfaceKind = "admin_surface" | "standalone_storefront";

export interface HostClassification {
  kind: HostSurfaceKind;
  hostname: string;
  edition: AppEdition;
  subdomainSlug: string | null;
  customDomain: string | null;
  isRootTenantHost: boolean;
  allowSaasLanding: false;
  allowAdminOnHost: boolean;
  externalAdminOrigin: string | null;
}

export function isLocalOrIpHost(hostname: string): boolean {
  return !hostname || hostname === "localhost" || hostname === "127.0.0.1" ||
    hostname === "::1" || hostname.endsWith(".local") ||
    hostname.endsWith(".localhost") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);
}

export function normalizeHostname(rawHost: string): string {
  return (rawHost || "").trim().toLowerCase()
    .replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "");
}

export function classifyHost(
  rawHostname: string = typeof window !== "undefined" ? window.location.hostname : "localhost",
  resolvedEnv = resolveRuntimeEnv(),
): HostClassification {
  const hostname = normalizeHostname(rawHostname);
  const adminDomain = resolvedEnv.domains.adminDomain;
  if (adminDomain && hostname === adminDomain) {
    return {
      kind: "admin_surface", hostname, edition: "self_hosted",
      subdomainSlug: null, customDomain: null, isRootTenantHost: false,
      allowSaasLanding: false, allowAdminOnHost: true, externalAdminOrigin: null,
    };
  }
  return {
    kind: "standalone_storefront", hostname, edition: "self_hosted",
    subdomainSlug: resolvedEnv.deployment.defaultTenantSlug || null,
    customDomain: isLocalOrIpHost(hostname) ? null : hostname,
    isRootTenantHost: true, allowSaasLanding: false,
    allowAdminOnHost: !adminDomain,
    externalAdminOrigin: adminDomain ? `https://${adminDomain}` : null,
  };
}

export function buildPublicRestaurantUrl(
  _restaurant: { slug: string; custom_domain?: string | null },
  subpath: string = "",
  resolvedEnv = resolveRuntimeEnv(),
): string {
  const path = subpath ? (subpath.startsWith("/") ? subpath : `/${subpath}`) : "/commander";
  const storefrontDomain = resolvedEnv.domains.storefrontDomain;
  if (storefrontDomain) return `https://${storefrontDomain}${path}`;
  const origin = typeof window !== "undefined" && window.location?.origin
    ? window.location.origin : resolvedEnv.appBaseUrl;
  return `${origin}${path}`;
}
