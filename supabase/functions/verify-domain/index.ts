// Caddy 2 On-Demand TLS domain authorization endpoint (`GET /functions/v1/verify-domain?domain=...`)
// Returns 200 OK only if the requested hostname is a configured platform domain,
// an active SaaS restaurant subdomain (<slug>.<base_domain>), or a published restaurant custom_domain.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const supabaseAdmin =
  supabaseUrl && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey)
    : null;

const rawLandingDomain = (Deno.env.get("LANDING_DOMAIN") || "").trim().toLowerCase();

const envAllowedDomains = new Set(
  [
    rawLandingDomain,
    rawLandingDomain ? `www.${rawLandingDomain}` : "",
    Deno.env.get("ADMIN_DOMAIN"),
    Deno.env.get("STOREFRONT_DOMAIN"),
    Deno.env.get("STUDIO_DOMAIN"),
    Deno.env.get("BASE_TENANT_DOMAIN"),
  ]
    .map((d) => (d || "").trim().toLowerCase())
    .filter(Boolean),
);

serve(async (req: Request) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const url = new URL(req.url);
  const domain = (url.searchParams.get("domain") || "").trim().toLowerCase();

  if (!domain || domain.length > 253 || /^\d+\.\d+\.\d+\.\d+$/.test(domain)) {
    return new Response("Forbidden", { status: 403 });
  }

  if (envAllowedDomains.has(domain)) {
    return new Response("OK", { status: 200 });
  }

  if (!supabaseAdmin) {
    return new Response("Service Unavailable", { status: 503 });
  }

  const { data, error } = await supabaseAdmin.rpc("is_allowed_tls_domain", {
    p_domain: domain,
  });

  if (error || !data) {
    return new Response("Domain not authorized", { status: 403 });
  }

  return new Response("OK", { status: 200 });
});
