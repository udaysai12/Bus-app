import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  API_PREFIX: z.string().default('/api/v1'),
  CORS_ORIGIN: z.string().default('*'),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  OTP_MODE: z.enum(['mock', 'live']).default('mock'),
  MOCK_OTP_CODE: z.string().default('123456'),
  TURNSTILE_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  TURNSTILE_SECRET_KEY: z.string().optional().default(''),
  SEAT_LOCK_TTL_SECONDS: z.coerce.number().int().positive().default(600),
  EXPIRY_WORKER_INTERVAL_MS: z.coerce.number().int().positive().default(15000),
  PAYMENT_PROVIDER: z.enum(['mock', 'razorpay']).default('mock'),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  R2_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  R2_ACCOUNT_ID: z.string().optional().default(''),
  R2_ENDPOINT: z.string().optional().default(''),
  R2_ACCESS_KEY_ID: z.string().optional().default(''),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(''),
  R2_BUCKET_NAME: z.string().default('lsd-travels-assets'),
  R2_PUBLIC_CDN_URL: z.string().default('http://localhost:4000/uploads'),
  FCM_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  ADMIN_SEED_EMAIL: z.string().email().default('admin@lsdtravels.com'),
  ADMIN_SEED_PASSWORD: z.string().min(6).default('Admin@12345'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
