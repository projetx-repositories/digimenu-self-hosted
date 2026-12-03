#!/bin/bash
# Executed inside a subshell so shell flags never leak into Postgres docker-entrypoint.sh when sourced
(
  set -e

  psql -v ON_ERROR_STOP=1 --username "supabase_admin" --dbname "${POSTGRES_DB:-postgres}" <<EOSQL
-- Synchronize internal Supabase service role passwords with POSTGRES_PASSWORD
ALTER USER supabase_admin WITH PASSWORD '${POSTGRES_PASSWORD}';
ALTER USER postgres WITH PASSWORD '${POSTGRES_PASSWORD}';
DO \$\$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN
    EXECUTE format('ALTER USER authenticator WITH PASSWORD %L', '${POSTGRES_PASSWORD}');
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    EXECUTE format('ALTER USER supabase_auth_admin WITH PASSWORD %L', '${POSTGRES_PASSWORD}');
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_storage_admin') THEN
    EXECUTE format('ALTER USER supabase_storage_admin WITH PASSWORD %L', '${POSTGRES_PASSWORD}');
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_functions_admin') THEN
    EXECUTE format('ALTER USER supabase_functions_admin WITH PASSWORD %L', '${POSTGRES_PASSWORD}');
  END IF;
END
\$\$;

-- Required schemas for Realtime, Extensions, and DigiMenu migration ledger
CREATE SCHEMA IF NOT EXISTS _realtime AUTHORIZATION supabase_admin;
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO PUBLIC, anon, authenticated, service_role;

CREATE SCHEMA IF NOT EXISTS supabase_migrations;
CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
  version text PRIMARY KEY,
  name text,
  checksum text,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Core extensions used by DigiMenu (UUIDs, PostGIS dine-in geofence, pg_cron session expiry)
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

GRANT USAGE ON SCHEMA cron TO postgres, supabase_admin;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres, supabase_admin;

-- Ensure Realtime publication exists
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END
\$\$;
EOSQL
)
