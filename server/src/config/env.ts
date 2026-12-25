import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const DEV_JWT_FALLBACK = 'campus360-dev-only-jwt-secret-never-use-in-prod-2026';
const DEV_REFRESH_FALLBACK = 'campus360-dev-only-refresh-secret-never-use-in-prod-2026';
const DEV_ADMIN_FALLBACK = 'Campus360@LocalDev2026!';
const DEV_DEMO_FALLBACK = 'Campus360@Demo2026';

const KNOWN_DEV_PASSWORDS = new Set([
  DEV_ADMIN_FALLBACK.toLowerCase(),
  DEV_DEMO_FALLBACK.toLowerCase(),
  'campus360@admin2026',
  'changeme@strong2026!',
  'password123',
]);

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  MONGODB_URI: z.string().optional(),
  USE_IN_MEMORY_DB: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  JWT_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default('1d'),
  JWT_REFRESH_SECRET: z.string().optional(),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().default('admin@campus360.edu'),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().optional(),
  BOOTSTRAP_INSTITUTION_NAME: z.string().default('Apex Institute of Technology & Sciences'),
  BOOTSTRAP_INSTITUTION_CODE: z.string().default('AITS'),
  // Strictly opt-in flags
  AUTO_SEED_DEMO: z.string().optional(),
  ENABLE_DEMO_LOGIN_HELPER: z.string().optional(),
  ISOLATED_EVAL_ENV: z.string().optional(),
  DEMO_ACCOUNT_PASSWORD: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(500),
});

export interface ValidatedEnv {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  CLIENT_URL: string;
  CORS_ORIGINS: string;
  corsOriginList: string[];
  MONGODB_URI?: string;
  USE_IN_MEMORY_DB: boolean;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_REFRESH_SECRET: string;
  BOOTSTRAP_ADMIN_EMAIL: string;
  BOOTSTRAP_ADMIN_PASSWORD: string;
  BOOTSTRAP_INSTITUTION_NAME: string;
  BOOTSTRAP_INSTITUTION_CODE: string;
  AUTO_SEED_DEMO: boolean;
  ENABLE_DEMO_LOGIN_HELPER: boolean;
  ISOLATED_EVAL_ENV: boolean;
  DEMO_ACCOUNT_PASSWORD: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  RATE_LIMIT_WINDOW_MS: number;
  RATE_LIMIT_MAX: number;
}

const WEAK_PLACEHOLDERS = [
  'replace_with',
  'changeme',
  'dev-only',
  'secret',
  'password123',
  'campus360-dev',
];

const isWeakSecret = (value: string): boolean => {
  if (value.length < 32) return true;
  const lower = value.toLowerCase();
  return WEAK_PLACEHOLDERS.some((p) => lower.includes(p));
};

export const isDisallowedDefaultPassword = (value?: string): boolean => {
  if (!value) return true;
  return value.length < 12 || KNOWN_DEV_PASSWORDS.has(value.trim().toLowerCase());
};

export const validateEnv = (raw: NodeJS.ProcessEnv): ValidatedEnv => {
  const parsed = rawEnvSchema.safeParse(raw);
  if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    throw new Error('Environment validation failed');
  }

  const d = parsed.data;
  const isProd = d.NODE_ENV === 'production';
  const isolatedEvalEnv = d.ISOLATED_EVAL_ENV === 'true';

  const autoSeedDemo =
    d.AUTO_SEED_DEMO !== undefined
      ? d.AUTO_SEED_DEMO === 'true'
      : d.NODE_ENV === 'development';

  const enableDemoHelper =
    d.ENABLE_DEMO_LOGIN_HELPER !== undefined
      ? d.ENABLE_DEMO_LOGIN_HELPER === 'true'
      : d.NODE_ENV !== 'production' && autoSeedDemo;

  // Fail closed in production if required secrets, DB, or demo isolation rules are violated
  if (isProd) {
    const errors: string[] = [];
    if (!d.MONGODB_URI || d.USE_IN_MEMORY_DB) {
      errors.push('MONGODB_URI is required in production and USE_IN_MEMORY_DB must be false.');
    }
    if (!d.JWT_SECRET || isWeakSecret(d.JWT_SECRET)) {
      errors.push('JWT_SECRET must be set to a strong secret (>= 32 chars) in production.');
    }
    if (!d.JWT_REFRESH_SECRET || isWeakSecret(d.JWT_REFRESH_SECRET)) {
      errors.push('JWT_REFRESH_SECRET must be set to a strong secret (>= 32 chars) in production.');
    }
    if (d.JWT_SECRET && d.JWT_REFRESH_SECRET && d.JWT_SECRET === d.JWT_REFRESH_SECRET) {
      errors.push('JWT_REFRESH_SECRET must be distinct from JWT_SECRET in production.');
    }
    if (d.BOOTSTRAP_ADMIN_PASSWORD && isDisallowedDefaultPassword(d.BOOTSTRAP_ADMIN_PASSWORD)) {
      errors.push(
        'BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters and must not match any default/demo password in production.'
      );
    }
    if ((autoSeedDemo || enableDemoHelper) && !isolatedEvalEnv) {
      errors.push(
        'AUTO_SEED_DEMO and ENABLE_DEMO_LOGIN_HELPER are forbidden in production unless ISOLATED_EVAL_ENV=true is explicitly set for an isolated evaluation deployment.'
      );
    }
    if ((autoSeedDemo || enableDemoHelper) && isolatedEvalEnv && isDisallowedDefaultPassword(d.DEMO_ACCOUNT_PASSWORD)) {
      errors.push(
        'When ISOLATED_EVAL_ENV=true with demo accounts enabled in production, DEMO_ACCOUNT_PASSWORD must be explicitly configured (>= 12 chars, non-default).'
      );
    }
    if (errors.length > 0) {
      throw new Error(`Production environment security check failed:\n- ${errors.join('\n- ')}`);
    }
  }

  const corsOriginList = d.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return {
    NODE_ENV: d.NODE_ENV,
    PORT: d.PORT,
    CLIENT_URL: d.CLIENT_URL,
    CORS_ORIGINS: d.CORS_ORIGINS,
    corsOriginList,
    MONGODB_URI: d.MONGODB_URI,
    USE_IN_MEMORY_DB: d.USE_IN_MEMORY_DB,
    JWT_SECRET: d.JWT_SECRET || DEV_JWT_FALLBACK,
    JWT_EXPIRES_IN: d.JWT_EXPIRES_IN,
    JWT_REFRESH_SECRET: d.JWT_REFRESH_SECRET || DEV_REFRESH_FALLBACK,
    BOOTSTRAP_ADMIN_EMAIL: d.BOOTSTRAP_ADMIN_EMAIL,
    // Never supply a default bootstrap admin password in production
    BOOTSTRAP_ADMIN_PASSWORD: isProd ? d.BOOTSTRAP_ADMIN_PASSWORD || '' : d.BOOTSTRAP_ADMIN_PASSWORD || DEV_ADMIN_FALLBACK,
    BOOTSTRAP_INSTITUTION_NAME: d.BOOTSTRAP_INSTITUTION_NAME,
    BOOTSTRAP_INSTITUTION_CODE: d.BOOTSTRAP_INSTITUTION_CODE,
    AUTO_SEED_DEMO: autoSeedDemo,
    ENABLE_DEMO_LOGIN_HELPER: enableDemoHelper,
    ISOLATED_EVAL_ENV: isolatedEvalEnv,
    DEMO_ACCOUNT_PASSWORD: isProd ? d.DEMO_ACCOUNT_PASSWORD || '' : d.DEMO_ACCOUNT_PASSWORD || DEV_DEMO_FALLBACK,
    CLOUDINARY_CLOUD_NAME: d.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: d.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: d.CLOUDINARY_API_SECRET,
    RATE_LIMIT_WINDOW_MS: d.RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_MAX: d.RATE_LIMIT_MAX,
  };
};

export const env: ValidatedEnv = validateEnv(process.env);
