import dotenv from 'dotenv'

dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '../.env' })
dotenv.config()

export const config = {
  port: Number(process.env.API_PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://127.0.0.1:5173',
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgres://ascm:ascm_password@localhost:5432/ascm_brest',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
}
