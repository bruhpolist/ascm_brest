import { startMqttAiWorkers } from './mqtt/analytics/jobs.js'
import { mqttRouter } from './mqtt/router.js'
import { startMqttService } from './mqtt/service.js'
import type express from 'express'
import { registerAnalyticsService, startAnalyticsServiceWorkers } from './analytics/index.js'

export function registerPlatformModules(app: express.Express) {
  registerAnalyticsService(app)
  app.use('/api/mqtt', mqttRouter)
}

export function startPlatformModuleWorkers() {
  startAnalyticsServiceWorkers()
  startMqttService()
  startMqttAiWorkers()
}
