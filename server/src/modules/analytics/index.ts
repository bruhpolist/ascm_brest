import type express from 'express'
import { startStatisticsAiAnalysisScheduler } from './ai-scheduler.js'
import { analyticsLegacyRouter, analyticsRouter } from './router.js'

export const analyticsServiceManifest = {
  id: 'extbel-analytics',
  name: 'ExtBel Analytics',
  apiBasePath: '/api/analytics',
  legacyApiBasePath: '/api/statistics',
  realtimeEvents: [
    'analytics-settings:changed',
    'statistics-ai-analysis:changed',
    'warnings:changed',
  ],
  storage: [
    'analytics_module_settings',
    'daily_reports',
    'daily_report_rows',
    'statistics_ai_analyses',
    'statistics_ai_snapshots',
    'statistics_ai_jobs',
  ],
} as const

export function registerAnalyticsService(app: express.Express) {
  app.use(analyticsServiceManifest.apiBasePath, analyticsRouter)
  app.use(analyticsServiceManifest.legacyApiBasePath, analyticsLegacyRouter)
}

export function startAnalyticsServiceWorkers() {
  return startStatisticsAiAnalysisScheduler()
}
