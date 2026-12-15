export interface GeneratedSecrets {
  POSTGRES_DB: string;
  POSTGRES_PASSWORD: string;
  JWT_SECRET: string;
  JWT_EXPIRY: string;
  SECRET_KEY_BASE: string;
  ANON_KEY: string;
  SERVICE_ROLE_KEY: string;
  DASHBOARD_USERNAME: string;
  DASHBOARD_PASSWORD: string;
  GENERATED_INITIAL_ADMIN_PASSWORD: string;
}

export interface SupabaseJwtClaims {
  role: string;
  iss: string;
  iat: number;
  exp: number;
}

export function signSupabaseJwt(role: string, jwtSecret: string, nowSeconds?: number): string;
export function verifySupabaseJwt(token: string, jwtSecret: string): SupabaseJwtClaims;
export function randomAlphanumeric(length: number): string;
export function generateInstanceSecrets(nowSeconds?: number): GeneratedSecrets;
export function parseEnvFile(content: string): Record<string, string>;
export function ensureSecretsFile(
  secretsFilePath: string,
  options?: { force?: boolean },
): { created: boolean; secrets: GeneratedSecrets | Record<string, string> };
