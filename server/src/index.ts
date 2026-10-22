import { registerStaticClient } from './static-client.js'
import { ensureBootstrapAdmin } from './bootstrap-admin.js'
import { stopMqttService } from './modules/mqtt/service.js'
import http from 'node:http'
import cors from 'cors'
import express from 'express'
import { config } from './config.js'
import { checkDatabaseConnection, db } from './db.js'
import { runMigrations } from './migrations.js'
import { registerOpenApi } from './openapi.js'
import { initRealtime } from './realtime.js'
import { apiRouter } from './routes.js'
import { registerPlatformModules, startPlatformModuleWorkers } from './modules/index.js'

const app = express()
app.disable('x-powered-by')
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1)
const server = http.createServer(app)
initRealtime(server)

app.use(cors({ origin: config.clientOrigin, credentials: true }))
app.use(express.json({ limit: '3mb' }))

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.get('/health/db', async (_req, res, next) => {
  try {
    const row = await checkDatabaseConnection()
    res.json({ status: 'ok', databaseTime: row.now })
  } catch (error) {
    next(error)
  }
})

registerOpenApi(app)
registerPlatformModules(app)
app.use('/api', apiRouter)
app.use('/api', (_req, res) => { res.status(404).json({ message: 'API-маршрут не найден' }) })
if (config.serveClient) registerStaticClient(app)

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error)
  res.status(500).json({ message: 'Внутренняя ошибка сервера' })
})

async function bootstrap() {
  // PostgreSQL may still be starting when Railway starts the application.
  for (let attempt = 0; ; attempt++) {
    try { await checkDatabaseConnection(); break }
    catch (error) {
      if (attempt >= 19) throw error
      console.log('Ожидаем PostgreSQL…')
      await new Promise(resolve => setTimeout(resolve, 2000))
    }
  }
  await runMigrations()
  await ensureBootstrapAdmin()
  startPlatformModuleWorkers()

  await new Promise<void>((resolve, reject) => {
    const handleListenError = (error: NodeJS.ErrnoException) => reject(error)
    server.once('error', handleListenError)
    server.listen(config.port, '0.0.0.0', () => {
      server.off('error', handleListenError)
      console.log(`API запущен на http://localhost:${config.port}`)
      resolve()
    })
  })
}

let stopping = false
async function shutdown() {
  if (stopping) return
  stopping = true
  const deadline = setTimeout(() => process.exit(1), 10000)
  deadline.unref()
  server.close()
  await stopMqttService()
  await db.end()
  process.exit(0)
}
process.on('SIGINT', () => { void shutdown() })
process.on('SIGTERM', () => { void shutdown() })

bootstrap().catch((error) => {
  if ((error as NodeJS.ErrnoException)?.code === 'EADDRINUSE') {
    console.error(`Порт ${config.port} уже занят. API, вероятно, уже запущен в другом процессе.`)
    process.exit(1)
  }
  console.error('Не удалось запустить API')
  console.error(error)
  process.exit(1)
})
