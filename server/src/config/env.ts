import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  MONGODB_URI: z.string().optional(),
  USE_IN_MEMORY_DB: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  JWT_SECRET: z
    .string()
    .min(16)
    .default('campus360-dev-jwt-secret-key-change-in-production-2026'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('campus360-dev-refresh-secret-key-change-in-production-2026'),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().default('admin@campus360.edu'),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(8).default('Campus360@Admin2026'),
  BOOTSTRAP_INSTITUTION_NAME: z.string().default('Apex Institute of Technology & Sciences'),
  BOOTSTRAP_INSTITUTION_CODE: z.string().default('AITS'),
  AUTO_SEED_DEMO: z
    .string()
    .transform((v) => v !== 'false')
    .default('true'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(500),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = {
  ...parsed.data,
  corsOriginList: parsed.data.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};
