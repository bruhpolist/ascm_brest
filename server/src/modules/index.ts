import type express from 'express'
import { registerAnalyticsService, startAnalyticsServiceWorkers } from './analytics/index.js'

export function registerPlatformModules(app: express.Express) {
  registerAnalyticsService(app)
}

export function startPlatformModuleWorkers() {
  return startAnalyticsServiceWorkers()
}
