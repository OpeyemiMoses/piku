import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const DEFAULT_DEV_AUTH_SECRET = 'dev-only-change-me-in-production-32bytes';
const DEFAULT_DEV_ADMIN_KEY = 'dev-admin-key-change-me';

const ApiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_BASE_URL: z.string().url().optional(),
  WEB_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  AUTH_SECRET: z.string().min(16).default(DEFAULT_DEV_AUTH_SECRET),
  ADMIN_API_KEY: z.string().min(8).default(DEFAULT_DEV_ADMIN_KEY),
  DATABASE_URL: z.string().optional(),
  PIKU_PGLITE_DIR: z.string().default('.piku-data/pg'),
  SPRITES_TOKEN: z.string().optional(),
  SPRITES_API_BASE: z.string().url().default('https://api.sprites.dev'),
  SPRITES_API_VERSION: z.string().default('2026-12-01'),
  SPRITES_ORG: z.string().optional(),
  SPRITES_RUNTIME_MODE: z.enum(['auto', 'local', 'fly']).default('auto'),
  SPRITES_CONNECTOR_PROVIDER: z.string().default('openrouter'),
  SPRITES_CONNECTOR_CONNECTION_ID: z.string().optional(),
  SPRITES_CONNECTOR_GATEWAY_BASE: z.string().url().default('http://sprite.internal/v1/gateway'),
  OPENROUTER_MODEL: z.string().default('openai/gpt-4o-mini'),
  PIKU_AUTONOMOUS_IDLE_MINUTES: z.coerce.number().int().min(1).default(3),
  PIKU_DIARY_COOLDOWN_MINUTES: z.coerce.number().int().min(1).default(10),
  PIKU_SCHEDULER_POLL_MS: z.coerce.number().int().min(5000).default(90_000),
  PIKU_DISABLE_RATE_LIMIT: z.string().optional(),
  PIKU_STATIC_DIR: z.string().optional(),
});

export interface ApiRuntimeConfig {
  nodeEnv: 'development' | 'test' | 'staging' | 'production';
  port: number;
  apiBaseUrl: string;
  webOrigin: string;
  authSecret: string;
  adminApiKey: string;
  autonomousIdleMinutes: number;
  diaryCooldownMinutes: number;
  schedulerPollMs: number;
  staticDir?: string;
}

export function loadDotEnvFiles(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
    break;
  }
}

export function loadApiConfig(env: NodeJS.ProcessEnv = process.env): ApiRuntimeConfig {
  const parsed = ApiEnvSchema.safeParse({
    NODE_ENV: env.NODE_ENV || 'development',
    PORT: env.PORT || 4000,
    API_BASE_URL: env.API_BASE_URL || undefined,
    WEB_ORIGIN: env.WEB_ORIGIN || 'http://localhost:5173',
    AUTH_SECRET: env.AUTH_SECRET || DEFAULT_DEV_AUTH_SECRET,
    ADMIN_API_KEY: env.ADMIN_API_KEY || DEFAULT_DEV_ADMIN_KEY,
    DATABASE_URL: env.DATABASE_URL || undefined,
    PIKU_PGLITE_DIR: env.PIKU_PGLITE_DIR || '.piku-data/pg',
    SPRITES_TOKEN: env.SPRITES_TOKEN || undefined,
    SPRITES_API_BASE: env.SPRITES_API_BASE || 'https://api.sprites.dev',
    SPRITES_API_VERSION: env.SPRITES_API_VERSION || '2026-12-01',
    SPRITES_ORG: env.SPRITES_ORG || undefined,
    SPRITES_RUNTIME_MODE: env.SPRITES_RUNTIME_MODE || 'auto',
    SPRITES_CONNECTOR_PROVIDER: env.SPRITES_CONNECTOR_PROVIDER || 'openrouter',
    SPRITES_CONNECTOR_CONNECTION_ID: env.SPRITES_CONNECTOR_CONNECTION_ID || undefined,
    SPRITES_CONNECTOR_GATEWAY_BASE: env.SPRITES_CONNECTOR_GATEWAY_BASE || 'http://sprite.internal/v1/gateway',
    OPENROUTER_MODEL: env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
    PIKU_AUTONOMOUS_IDLE_MINUTES: env.PIKU_AUTONOMOUS_IDLE_MINUTES || 3,
    PIKU_DIARY_COOLDOWN_MINUTES: env.PIKU_DIARY_COOLDOWN_MINUTES || 10,
    PIKU_SCHEDULER_POLL_MS: env.PIKU_SCHEDULER_POLL_MS || 90_000,
    PIKU_DISABLE_RATE_LIMIT: env.PIKU_DISABLE_RATE_LIMIT || undefined,
    PIKU_STATIC_DIR: env.PIKU_STATIC_DIR || undefined,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`[piku-api] Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;
  if (data.NODE_ENV === 'production') {
    if (data.AUTH_SECRET === DEFAULT_DEV_AUTH_SECRET || data.AUTH_SECRET.length < 24) {
      throw new Error('[piku-api] Production requires a strong AUTH_SECRET (at least 24 characters).');
    }
    if (data.ADMIN_API_KEY === DEFAULT_DEV_ADMIN_KEY) {
      throw new Error('[piku-api] Production requires a non-default ADMIN_API_KEY.');
    }
  }

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    apiBaseUrl: data.API_BASE_URL || `http://localhost:${data.PORT}`,
    webOrigin: data.WEB_ORIGIN,
    authSecret: data.AUTH_SECRET,
    adminApiKey: data.ADMIN_API_KEY,
    autonomousIdleMinutes: data.PIKU_AUTONOMOUS_IDLE_MINUTES,
    diaryCooldownMinutes: data.PIKU_DIARY_COOLDOWN_MINUTES,
    schedulerPollMs: data.PIKU_SCHEDULER_POLL_MS,
    staticDir: data.PIKU_STATIC_DIR || undefined,
  };
}
