import type express from 'express'
import { analyticsLegacyRouter, analyticsRouter } from './analytics/router.js'
import { startStatisticsAiAnalysisScheduler } from './analytics/ai-scheduler.js'

export function registerPlatformModules(app: express.Express) {
  app.use('/api/analytics', analyticsRouter)
  app.use('/api/statistics', analyticsLegacyRouter)
}

export function startPlatformModuleWorkers() {
  startStatisticsAiAnalysisScheduler()
}
