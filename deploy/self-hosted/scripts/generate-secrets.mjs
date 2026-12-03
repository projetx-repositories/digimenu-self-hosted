#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/**
 * Signs a valid HS256 JWT compatible with GoTrue, PostgREST, Realtime, and Storage.
 */
export function signSupabaseJwt(role, jwtSecret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long");
  }

  const header = { alg: "HS256", typ: "JWT" };
  const tenYearsInSeconds = 10 * 365 * 24 * 60 * 60;
  const payload = {
    role,
    iss: "supabase",
    iat: nowSeconds,
    exp: nowSeconds + tenYearsInSeconds,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac("sha256", jwtSecret)
    .update(signingInput)
    .digest();

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

/**
 * Verifies an HS256 JWT signature and returns decoded payload.
 */
export function verifySupabaseJwt(token, jwtSecret) {
  const parts = String(token).split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid JWT structure");
  }
  const [encodedHeader, encodedPayload, encodedSig] = parts;
  const expectedSig = base64UrlEncode(
    crypto
      .createHmac("sha256", jwtSecret)
      .update(`${encodedHeader}.${encodedPayload}`)
      .digest(),
  );

  if (expectedSig !== encodedSig) {
    throw new Error("Invalid JWT signature");
  }

  return JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
}

/**
 * Generates URL-safe & YAML-safe alphanumeric secrets (safe inside postgres:// URIs and kong.yml).
 */
export function randomAlphanumeric(length) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(length * 2);
  let out = "";
  for (let i = 0; i < bytes.length && out.length < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateInstanceSecrets(nowSeconds = Math.floor(Date.now() / 1000)) {
  const postgresPassword = randomAlphanumeric(40);
  const jwtSecret = randomAlphanumeric(64);
  const secretKeyBase = base64UrlEncode(crypto.randomBytes(64));
  const anonKey = signSupabaseJwt("anon", jwtSecret, nowSeconds);
  const serviceRoleKey = signSupabaseJwt("service_role", jwtSecret, nowSeconds);
  const generatedAdminPassword = randomAlphanumeric(20);
  const dashboardPassword = randomAlphanumeric(24);
  const initialSetupToken = randomAlphanumeric(40);

  return {
    POSTGRES_DB: "postgres",
    POSTGRES_PASSWORD: postgresPassword,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRY: "3600",
    SECRET_KEY_BASE: secretKeyBase,
    ANON_KEY: anonKey,
    SERVICE_ROLE_KEY: serviceRoleKey,
    DASHBOARD_USERNAME: "supabase",
    DASHBOARD_PASSWORD: dashboardPassword,
    INITIAL_SETUP_TOKEN: initialSetupToken,
    GENERATED_INITIAL_ADMIN_PASSWORD: generatedAdminPassword,
  };
}

export function parseEnvFile(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function writeSecretsObject(secretsFilePath, secrets) {
  const lines = [
    "# ==============================================================================",
    "# DigiMenu Self-Hosted — Instance Cryptographic Secrets (DO NOT COMMIT)",
    `# Generated at: ${new Date().toISOString()}`,
    "# Keep a secure off-host backup of this file alongside database backups.",
    "# ==============================================================================",
    ...Object.entries(secrets).map(([k, v]) => `${k}=${v}`),
    "",
  ];

  fs.mkdirSync(path.dirname(secretsFilePath), { recursive: true });
  fs.writeFileSync(secretsFilePath, lines.join("\n"), { encoding: "utf8", mode: 0o600 });
  try {
    fs.chmodSync(secretsFilePath, 0o600);
  } catch {
    // Ignore chmod limitations on Windows hosts
  }
}

export function ensureSecretsFile(secretsFilePath, { force = false } = {}) {
  if (!force && fs.existsSync(secretsFilePath)) {
    const existing = parseEnvFile(fs.readFileSync(secretsFilePath, "utf8"));
    if (
      existing.POSTGRES_PASSWORD &&
      existing.JWT_SECRET &&
      existing.ANON_KEY &&
      existing.SERVICE_ROLE_KEY &&
      existing.SECRET_KEY_BASE
    ) {
      let updated = false;
      if (!existing.DASHBOARD_USERNAME) {
        existing.DASHBOARD_USERNAME = "supabase";
        updated = true;
      }
      if (!existing.DASHBOARD_PASSWORD) {
        existing.DASHBOARD_PASSWORD = randomAlphanumeric(24);
        updated = true;
      }
      if (!existing.GENERATED_INITIAL_ADMIN_PASSWORD) {
        existing.GENERATED_INITIAL_ADMIN_PASSWORD = randomAlphanumeric(20);
        updated = true;
      }
      if (!existing.INITIAL_SETUP_TOKEN) {
        existing.INITIAL_SETUP_TOKEN = randomAlphanumeric(40);
        updated = true;
      }
      if (updated) {
        writeSecretsObject(secretsFilePath, existing);
      }
      return { created: false, secrets: existing };
    }
  }

  const secrets = generateInstanceSecrets();
  writeSecretsObject(secretsFilePath, secrets);

  return { created: true, secrets };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const targetArg = args.find((a) => !a.startsWith("--"));
  const defaultTarget = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../.env.secrets",
  );
  const targetPath = targetArg ? path.resolve(process.cwd(), targetArg) : defaultTarget;

  const { created } = ensureSecretsFile(targetPath, { force });
  console.log(
    created
      ? `[digimenu-secrets] Created cryptographic secrets in ${targetPath}`
      : `[digimenu-secrets] Reusing existing valid secrets in ${targetPath}`,
  );
}
