#!/bin/sh
set -eu

json_escape() {
  printf '%s' "${1:-}" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e ':a;N;$!ba;s/\n/\\n/g'
}

TARGET="/tmp/runtime-config.js"
PUBLIC_HTML_TARGET="/usr/share/nginx/html/runtime-config.js"

cat <<EOF > "${TARGET}"
// Auto-generated at container boot by 40-generate-runtime-config.sh
window.__DIGIMENU_RUNTIME_CONFIG__ = {
  APP_EDITION: "$(json_escape "${APP_EDITION:-self_hosted}")",
  SUPABASE_URL: "$(json_escape "${PUBLIC_SUPABASE_URL:-self}")",
  SUPABASE_PUBLISHABLE_KEY: "$(json_escape "${SUPABASE_ANON_KEY:-}")",
  SUPABASE_ANON_KEY: "$(json_escape "${SUPABASE_ANON_KEY:-}")",
  APP_BASE_URL: "$(json_escape "${PUBLIC_APP_URL:-}")",
  ADMIN_DOMAIN: "$(json_escape "${ADMIN_DOMAIN:-}")",
  STOREFRONT_DOMAIN: "$(json_escape "${STOREFRONT_DOMAIN:-}")",
  DEPLOYMENT_MODE: "$(json_escape "${DEPLOYMENT_MODE:-single}")",
  DEFAULT_TENANT_SLUG: "$(json_escape "${INITIAL_RESTAURANT_SLUG:-}")",
  PUBLIC_SIGNUP_ENABLED: "$(json_escape "${PUBLIC_SIGNUP_ENABLED:-false}")",
  MEDIA_PROVIDER: "$(json_escape "${MEDIA_PROVIDER:-supabase}")",
  IMGPROXY_TRANSFORM_ENABLED: "$(json_escape "${IMGPROXY_TRANSFORM_ENABLED:-true}")",
  CLOUDINARY_CLOUD_NAME: "$(json_escape "${CLOUDINARY_CLOUD_NAME:-}")",
  CLOUDINARY_UPLOAD_PRESET: "$(json_escape "${CLOUDINARY_UPLOAD_PRESET:-}")",
  CUSTOM_MEDIA_UPLOAD_URL: "$(json_escape "${CUSTOM_MEDIA_UPLOAD_URL:-}")",
  CUSTOM_MEDIA_PUBLIC_TOKEN: "$(json_escape "${CUSTOM_MEDIA_PUBLIC_TOKEN:-}")",
  PHONE_VALIDATION_MODE: "$(json_escape "${PHONE_VALIDATION_MODE:-e164}")",
  PHONE_VALIDATION_REGEX: "$(json_escape "${PHONE_VALIDATION_REGEX:-}")",
  DEFAULT_PHONE_DIAL_CODE: "$(json_escape "${DEFAULT_PHONE_DIAL_CODE:-+242}")",
  SENTRY_DSN: "$(json_escape "${SENTRY_DSN:-}")"
};
EOF

cp "${TARGET}" "${PUBLIC_HTML_TARGET}"
rm -f "${TARGET}"
