import dotenv from 'dotenv'

dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '../.env' })
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '../.env.local' })
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '.env.local' })
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? './server/.env.local' })
dotenv.config()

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
  openRouterApiKey:
    process.env.OPENROUTER_API_KEY ??
    process.env.OPEN_ROUTER_API_KEY ??
    process.env.OPENROUTER_KEY ??
    process.env.API_KEY ??
    process.env.api_key ??
    process.env.VITE_OPENROUTER_API_KEY ??
    process.env.VITE_OPEN_ROUTER_API_KEY ??
    process.env.VITE_API_KEY ??
    '',
  openRouterBaseUrl: process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
  openRouterModel: process.env.OPENROUTER_MODEL ?? 'nvidia/nemotron-3-ultra-550b-a55b:free',
  openRouterFallbackModels: (process.env.OPENROUTER_FALLBACK_MODELS ?? '')
    .split(',')
    .map((model) => model.trim())
    .filter(Boolean),
  openRouterTimeoutMs: Number(process.env.OPENROUTER_TIMEOUT_MS ?? 300_000),
  openRouterSiteUrl: process.env.OPENROUTER_SITE_URL ?? clientOrigin,
  openRouterAppName: process.env.OPENROUTER_APP_NAME ?? 'ASCM Brest',
}
