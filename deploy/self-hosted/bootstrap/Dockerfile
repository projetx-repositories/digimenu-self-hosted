ARG NODE_BASE_IMAGE=node:20.18.1-alpine
FROM ${NODE_BASE_IMAGE}

WORKDIR /bootstrap

COPY deploy/self-hosted/bootstrap/package.json ./package.json
RUN npm install --omit=dev --no-audit --no-fund

COPY deploy/self-hosted/bootstrap/bootstrap.mjs ./bootstrap.mjs
COPY supabase/migrations ./supabase/migrations
COPY supabase/seeds ./supabase/seeds
COPY docs/theme-previews/captures ./assets/theme-previews

USER node
ENTRYPOINT ["node", "/bootstrap/bootstrap.mjs"]
