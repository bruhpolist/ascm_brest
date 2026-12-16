import dotenv from 'dotenv'
import { existsSync, readFileSync } from 'node:fs'

dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '../.env' })
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '../.env.local' })
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '.env.local' })
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? './server/.env.local' })
dotenv.config()

// Read only AI credentials from the existing local client file.
// Do not inject client variables into the server environment or expose the token via VITE_.
const clientEnvPath = new URL('../../client/.env.local', import.meta.url)
const clientAiEnv = existsSync(clientEnvPath) ? dotenv.parse(readFileSync(clientEnvPath)) : {}

if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) throw new Error('DATABASE_URL обязателен в production')
const clientOrigin = process.env.CLIENT_ORIGIN ?? (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : 'http://localhost:5173')

export const config = {
  port: Number(process.env.PORT ?? process.env.API_PORT ?? 4000),
  clientOrigin,
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgres://ascm:ascm_password@localhost:5432/ascm_brest',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  authCookieName: process.env.AUTH_COOKIE_NAME ?? 'ascm_session',
  authSessionTtlDays: Number(process.env.AUTH_SESSION_TTL_DAYS ?? 7),
  authCookieSecure: process.env.AUTH_COOKIE_SECURE ? process.env.AUTH_COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production',
  serveClient: process.env.SERVE_CLIENT === 'true',
  seedDemoData: process.env.SEED_DEMO_DATA ? process.env.SEED_DEMO_DATA === 'true' : process.env.NODE_ENV !== 'production',
  bootstrapAdminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@ascm.local',
  bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '',
  cloudflareAccountId: (process.env.CLOUDFLARE_ACCOUNT_ID ?? process.env.CLOUDFLARE_APP_ID ?? clientAiEnv.CLOUDFLARE_ACCOUNT_ID ?? clientAiEnv.CLOUDFLARE_APP_ID ?? '').trim(),
  cloudflareApiToken: (process.env.CLOUDFLARE_API_TOKEN ?? clientAiEnv.CLOUDFLARE_API_TOKEN ?? '').trim(),
  cloudflareModel: process.env.CLOUDFLARE_MODEL?.trim() || '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
  cloudflareTimeoutMs: Number(process.env.CLOUDFLARE_TIMEOUT_MS ?? 600_000),
  openrouterApiKey: (process.env.OPENROUTER_API_KEY ?? process.env.API_KEY ?? clientAiEnv.OPENROUTER_API_KEY ?? clientAiEnv.API_KEY ?? '').trim(),
  openrouterModel: process.env.OPENROUTER_MODEL?.trim() || 'openrouter/free',
  openrouterTimeoutMs: Number(process.env.OPENROUTER_TIMEOUT_MS ?? 180_000),
}

export function isCloudflareAiConfigured() {
  return Boolean(config.cloudflareAccountId && config.cloudflareApiToken)
}

export function isOpenRouterAiConfigured() {
  return Boolean(config.openrouterApiKey)
}

export function isStatisticsAiConfigured() {
  return isCloudflareAiConfigured() || isOpenRouterAiConfigured()
}
