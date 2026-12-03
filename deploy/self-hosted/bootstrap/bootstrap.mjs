#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";

const { Client } = pg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = process.env.MIGRATIONS_DIR || path.join(__dirname, "supabase/migrations");
const SEEDS_DIR = process.env.SEEDS_DIR || path.join(__dirname, "supabase/seeds");
const THEME_ASSETS_DIR = process.env.THEME_ASSETS_DIR || path.join(__dirname, "assets/theme-previews");

const ADVISORY_LOCK_KEY = 84291042;

const parseBool = (val, fallback = false) => {
  if (val === undefined || val === null || val === "") return fallback;
  return ["true", "1", "yes"].includes(String(val).trim().toLowerCase());
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function sha256(content) {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function normalizeSql(content) {
  return content.replace(/\r\n/g, "\n");
}

async function waitForInternalSupabaseSchemas(dbClient, maxAttempts = 45) {
  console.log("[bootstrap] Waiting for PostgreSQL, GoTrue (auth.users), and Storage (storage.buckets) schemas...");
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { rows } = await dbClient.query(`
        SELECT
          to_regclass('auth.users') IS NOT NULL AS has_auth_users,
          to_regclass('storage.buckets') IS NOT NULL AS has_storage_buckets,
          to_regclass('storage.objects') IS NOT NULL AS has_storage_objects
      `);
      const status = rows[0];
      if (status?.has_auth_users && status?.has_storage_buckets && status?.has_storage_objects) {
        console.log("[bootstrap] Core Supabase schemas are ready.");
        return;
      }
    } catch (err) {
      console.warn(`[bootstrap] Readiness probe attempt ${attempt}/${maxAttempts}: ${err.message}`);
    }
    await sleep(2000);
  }
  throw new Error("Timed out waiting for GoTrue (auth.users) and Storage (storage.buckets) internal schemas.");
}

async function ensureMigrationLedger(dbClient) {
  await dbClient.query(`
    CREATE SCHEMA IF NOT EXISTS extensions;
    GRANT USAGE ON SCHEMA extensions TO PUBLIC, anon, authenticated, service_role;
    CREATE EXTENSION IF NOT EXISTS pgcrypto;
    CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
    CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        CREATE PUBLICATION supabase_realtime;
      END IF;
    END
    $$;

    CREATE SCHEMA IF NOT EXISTS supabase_migrations;
    CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
      version text PRIMARY KEY,
      name text,
      checksum text,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE supabase_migrations.schema_migrations ADD COLUMN IF NOT EXISTS name text;
    ALTER TABLE supabase_migrations.schema_migrations ADD COLUMN IF NOT EXISTS checksum text;
    ALTER TABLE supabase_migrations.schema_migrations ADD COLUMN IF NOT EXISTS applied_at timestamptz NOT NULL DEFAULT now();
  `);
}

async function applyMigrations(dbClient, { installDemoData = false } = {}) {
  await ensureMigrationLedger(dbClient);

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const { rows: appliedRows } = await dbClient.query(
    "SELECT version, checksum FROM supabase_migrations.schema_migrations",
  );
  const appliedMap = new Map(appliedRows.map((r) => [r.version, r.checksum]));

  let appliedCount = 0;

  for (const fileName of files) {
    const match = fileName.match(/^(\d+)_?(.*)\.sql$/);
    if (!match) continue;
    const [, version, name] = match;
    const rawSql = normalizeSql(fs.readFileSync(path.join(MIGRATIONS_DIR, fileName), "utf8"));
    const checksum = sha256(rawSql);

    if (appliedMap.has(version)) {
      const previousChecksum = appliedMap.get(version);
      if (previousChecksum && previousChecksum !== checksum) {
        console.warn(
          `[bootstrap] Checksum notice on already-applied migration ${fileName} (recorded=${previousChecksum.slice(0, 8)}, current=${checksum.slice(0, 8)})`,
        );
      }
      continue;
    }

    console.log(`[bootstrap] Applying migration ${fileName}...`);
    await dbClient.query("BEGIN");
    try {
      if (installDemoData) {
        await dbClient.query("SET LOCAL app.install_demo_data = 'true'");
      }
      await dbClient.query(rawSql);
      await dbClient.query(
        `INSERT INTO supabase_migrations.schema_migrations (version, name, checksum)
         VALUES ($1, $2, $3)
         ON CONFLICT (version) DO UPDATE SET checksum = EXCLUDED.checksum`,
        [version, name || fileName, checksum],
      );
      await dbClient.query("COMMIT");
      appliedCount += 1;
    } catch (err) {
      await dbClient.query("ROLLBACK");
      throw new Error(`Migration failed in ${fileName}: ${err.message}`);
    }
  }

  console.log(`[bootstrap] Migrations complete (${appliedCount} newly applied, ${files.length} total tracked).`);

  if (installDemoData) {
    const demoSeedPath = path.join(SEEDS_DIR, "demo_sapidite.sql");
    if (fs.existsSync(demoSeedPath)) {
      console.log("[bootstrap] Applying optional demo seed (demo_sapidite.sql)...");
      const demoSql = normalizeSql(fs.readFileSync(demoSeedPath, "utf8"));
      await dbClient.query(demoSql);
    }
  }

  // Notify PostgREST to reload schema & RPC signatures immediately
  await dbClient.query("NOTIFY pgrst, 'reload schema'");
}

async function configureInitialSetupGate(dbClient) {
  const token = process.env.INITIAL_SETUP_TOKEN || "";
  if (token.length < 32) {
    throw new Error("INITIAL_SETUP_TOKEN must contain at least 32 characters.");
  }
  const tokenHash = crypto.createHash("sha256").update(token, "utf8").digest("hex");
  await dbClient.query(
    `INSERT INTO private.initial_setup_gate (id, token_hash)
     SELECT 1, $1
     WHERE NOT EXISTS (
       SELECT 1 FROM public.platform_settings WHERE id = 1 AND setup_completed = true
     )
     ON CONFLICT (id) DO UPDATE SET token_hash = EXCLUDED.token_hash`,
    [tokenHash],
  );
}

async function syncThemePreviewAssets(supabaseAdmin) {
  if (!fs.existsSync(THEME_ASSETS_DIR)) {
    console.log("[bootstrap] No theme preview captures directory bundled, skipping asset sync.");
    return;
  }

  const themeDirs = fs
    .readdirSync(THEME_ASSETS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory());

  for (const dir of themeDirs) {
    const themeId = dir.name;
    const themeFolder = path.join(THEME_ASSETS_DIR, themeId);
    const assetFiles = fs
      .readdirSync(themeFolder)
      .filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f));

    for (const fileName of assetFiles) {
      const fullPath = path.join(themeFolder, fileName);
      const buffer = fs.readFileSync(fullPath);
      const storagePath = `${themeId}/${fileName}`;
      const ext = path.extname(fileName).toLowerCase();
      const contentType =
        ext === ".webp" ? "image/webp" : ext === ".png" ? "image/png" : "image/jpeg";

      const { error } = await supabaseAdmin.storage
        .from("theme-previews")
        .upload(storagePath, buffer, {
          contentType,
          upsert: true,
          cacheControl: "3600",
        });

      if (error) {
        console.warn(`[bootstrap] Warning uploading theme preview ${storagePath}: ${error.message}`);
      } else {
        console.log(`[bootstrap] Synced theme preview asset: theme-previews/${storagePath}`);
      }
    }
  }
}

async function provisionInitialOwner(dbClient, supabaseAdmin) {
  const email = (process.env.INITIAL_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = (process.env.INITIAL_ADMIN_PASSWORD || "").trim();

  if (!email) {
    console.log("[bootstrap] INITIAL_ADMIN_EMAIL not set; skipping automatic owner provisioning.");
    return;
  }

  const restaurantName = (process.env.INITIAL_RESTAURANT_NAME || "Mon Restaurant").trim();
  const restaurantSlug = (process.env.INITIAL_RESTAURANT_SLUG || "mon-restaurant")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "mon-restaurant";
  const currency = (process.env.INITIAL_RESTAURANT_CURRENCY || "FCFA").trim() || "FCFA";
  const isPublished = parseBool(process.env.INITIAL_RESTAURANT_PUBLISHED, true);
  const isSuperAdmin = parseBool(process.env.INITIAL_IS_SUPER_ADMIN, true);

  const { rows: existingUsers } = await dbClient.query(
    "SELECT id FROM auth.users WHERE lower(email) = $1 LIMIT 1",
    [email],
  );

  let userId = existingUsers[0]?.id || null;

  if (!userId) {
    if (!password || password.length < 8) {
      throw new Error(
        "INITIAL_ADMIN_PASSWORD (>= 8 chars) is required when creating INITIAL_ADMIN_EMAIL for the first time.",
      );
    }

    console.log(`[bootstrap] Creating initial owner account (${email}) and restaurant (${restaurantSlug})...`);
    // Note: Trigger `provision_restaurant_admin` on auth.users automatically creates
    // the restaurant, owner membership, and delivery_settings in the same transaction.
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: {
        provisioned_by: "digimenu_bootstrap",
      },
      user_metadata: {
        account_type: "restaurant_admin",
        restaurant_name: restaurantName,
        restaurant_slug: restaurantSlug,
      },
    });

    if (error || !data?.user?.id) {
      throw new Error(`Failed to provision initial owner via GoTrue: ${error?.message || "unknown error"}`);
    }

    userId = data.user.id;

    // Apply initial publication state and currency on the newly provisioned restaurant
    await dbClient.query(
      `UPDATE public.restaurants AS r
       SET currency = $1,
           is_published = $2,
           updated_at = now()
       FROM public.restaurant_members AS rm
       WHERE rm.restaurant_id = r.id
         AND rm.user_id = $3
         AND rm.role = 'owner'`,
      [currency, isPublished, userId],
    );
  } else {
    console.log(`[bootstrap] Initial owner account (${email}) already exists (id=${userId}); preserving existing state.`);
  }

  if (isSuperAdmin && userId) {
    await dbClient.query(
      `INSERT INTO public.admins (id, is_super_admin)
       VALUES ($1, true)
       ON CONFLICT (id) DO UPDATE SET is_super_admin = true`,
      [userId],
    );
    console.log(`[bootstrap] Verified super-admin privileges for ${email}.`);
  }
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const supabaseInternalUrl = process.env.SUPABASE_INTERNAL_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!databaseUrl || !supabaseInternalUrl || !serviceRoleKey) {
    throw new Error("DATABASE_URL, SUPABASE_INTERNAL_URL, and SUPABASE_SERVICE_ROLE_KEY are required.");
  }

  const dbClient = new Client({ connectionString: databaseUrl });
  await dbClient.connect();

  try {
    await waitForInternalSupabaseSchemas(dbClient);

    console.log("[bootstrap] Acquiring PostgreSQL advisory lock...");
    await dbClient.query("SELECT pg_advisory_lock($1)", [ADVISORY_LOCK_KEY]);

    try {
      const installDemoData = parseBool(process.env.INSTALL_DEMO_DATA, false);
      await applyMigrations(dbClient, { installDemoData });
      await configureInitialSetupGate(dbClient);

      const supabaseAdmin = createClient(supabaseInternalUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      await syncThemePreviewAssets(supabaseAdmin);
      await provisionInitialOwner(dbClient, supabaseAdmin);

      // Sync server-side platform edition, domains, signup & setup_completed policy
      const appEdition = "self_hosted";
      const deploymentMode = "single";
      const allowPublicSignup = false;

      const landingDomain = null;
      const adminDomain = (process.env.ADMIN_DOMAIN || "").trim().toLowerCase() || null;
      const storefrontDomain = (process.env.STOREFRONT_DOMAIN || "").trim().toLowerCase() || null;
      const baseTenantDomain = null;

      const { rows: ownerCheckRows } = await dbClient.query(
        `SELECT r.slug
         FROM public.restaurants AS r
         JOIN public.restaurant_members AS rm ON rm.restaurant_id = r.id
         WHERE rm.role IN ('owner', 'admin')
         ORDER BY r.created_at ASC
         LIMIT 1`,
      );
      const hasManagedRestaurant = ownerCheckRows.length > 0;
      const resolvedDefaultSlug =
        ownerCheckRows[0]?.slug ||
        (process.env.INITIAL_RESTAURANT_SLUG || "").trim().toLowerCase() ||
        null;

      await dbClient.query(
        `INSERT INTO public.platform_settings (
           id, app_edition, deployment_mode, allow_public_restaurant_signup, setup_completed,
           default_tenant_slug, landing_domain, admin_domain, storefront_domain, base_tenant_domain, updated_at
         )
         VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, now())
         ON CONFLICT (id) DO UPDATE
         SET app_edition = EXCLUDED.app_edition,
             deployment_mode = EXCLUDED.deployment_mode,
             allow_public_restaurant_signup = EXCLUDED.allow_public_restaurant_signup,
             setup_completed = (public.platform_settings.setup_completed OR EXCLUDED.setup_completed),
             default_tenant_slug = COALESCE(public.platform_settings.default_tenant_slug, EXCLUDED.default_tenant_slug),
             landing_domain = COALESCE(EXCLUDED.landing_domain, public.platform_settings.landing_domain),
             admin_domain = COALESCE(EXCLUDED.admin_domain, public.platform_settings.admin_domain),
             storefront_domain = COALESCE(EXCLUDED.storefront_domain, public.platform_settings.storefront_domain),
             base_tenant_domain = COALESCE(EXCLUDED.base_tenant_domain, public.platform_settings.base_tenant_domain),
             updated_at = now()`,
        [
          appEdition,
          deploymentMode,
          allowPublicSignup,
          hasManagedRestaurant,
          resolvedDefaultSlug,
          landingDomain,
          adminDomain,
          storefrontDomain,
          baseTenantDomain,
        ],
      );
      console.log(
        `[bootstrap] Platform policy configured (edition=${appEdition}, mode=${deploymentMode}, allowPublicSignup=${allowPublicSignup}, setupCompleted=${hasManagedRestaurant}).`,
      );

      console.log("[bootstrap] DigiMenu self-hosted initialization completed successfully.");
    } finally {
      await dbClient.query("SELECT pg_advisory_unlock($1)", [ADVISORY_LOCK_KEY]).catch(() => {});
    }
  } finally {
    await dbClient.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error("[bootstrap] FATAL ERROR:", err);
  process.exit(1);
});
