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

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error)
  res.status(500).json({ message: 'Внутренняя ошибка сервера' })
})

async function bootstrap() {
  await checkDatabaseConnection()
  await runMigrations()
  startPlatformModuleWorkers()

  await new Promise<void>((resolve, reject) => {
    const handleListenError = (error: NodeJS.ErrnoException) => reject(error)
    server.once('error', handleListenError)
    server.listen(config.port, () => {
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
