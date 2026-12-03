# ==============================================================================
# DigiMenu Web — Multi-Stage Reproducible Build ("Build Once, Deploy Anywhere")
# Runs unprivileged on port 8080 and injects runtime config at container boot.
# ==============================================================================
ARG NODE_BASE_IMAGE=node:20.18.1-alpine
ARG NGINX_UNPRIVILEGED_IMAGE=nginxinc/nginx-unprivileged:1.27.3-alpine

FROM ${NODE_BASE_IMAGE} AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html postcss.config.js tailwind.config.ts tsconfig*.json vite.config.ts components.json ./
COPY public ./public
COPY src ./src

# Build without baking cloud-specific secrets; values are injected via /runtime-config.js
RUN npm run build

FROM ${NGINX_UNPRIVILEGED_IMAGE} AS runner

USER root
COPY deploy/self-hosted/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/self-hosted/web/40-generate-runtime-config.sh /docker-entrypoint.d/40-generate-runtime-config.sh
COPY --from=builder /app/dist /usr/share/nginx/html
RUN chmod +x /docker-entrypoint.d/40-generate-runtime-config.sh \
    && chown -R nginx:nginx /usr/share/nginx/html

USER nginx
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
