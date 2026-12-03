#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "Docker Engine et Docker Compose v2 sont requis." >&2
  exit 1
fi

if [ ! -f .env.secrets ]; then
  if command -v node >/dev/null 2>&1; then
    node scripts/generate-secrets.mjs .env.secrets
  else
    docker run --rm -v "$PWD:/work" -w /work node:20.18.1-alpine \
      node scripts/generate-secrets.mjs /work/.env.secrets
  fi
fi

if [ ! -f digimenu.env ]; then
  cp digimenu.env.example digimenu.env
  echo "Configuration créée dans deploy/self-hosted/digimenu.env."
  echo "Renseignez PUBLIC_APP_URL et STOREFRONT_DOMAIN avant une mise en ligne."
fi

cat versions.env .env.secrets digimenu.env > .env
chmod 600 .env .env.secrets 2>/dev/null || true

compose() { docker compose --env-file .env -f docker-compose.yml "$@"; }
compose up -d db auth rest realtime imgproxy storage functions meta studio kong
compose run --rm digimenu-bootstrap
compose up -d --no-deps digimenu-web reverse-proxy

echo "DigiMenu self-hosted est démarré."
echo "Pour finaliser /setup, récupérez INITIAL_SETUP_TOKEN dans deploy/self-hosted/.env.secrets."
