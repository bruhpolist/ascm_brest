import { Router, type RequestHandler } from 'express'
import { requireAdmin, requireAuth } from '../../auth.js'
import { getLatestStatisticsAiAnalysis, getReportAnalyticsData } from './ai-statistics.js'
import { enqueueStatisticsAi, getStatisticsAiStatus, getAnalysisSchedule } from './ai-jobs.js'
import { db } from '../../db.js'
import { broadcastRealtime } from '../../realtime.js'
import { defaultAnalyticsSettings, normalizeAnalyticsSettings, type AnalyticsModuleSettings } from './config.js'

export const analyticsRouter = Router()
export const analyticsLegacyRouter = Router()

analyticsRouter.use(requireAuth)
analyticsLegacyRouter.use(requireAuth)

async function getStoredAnalyticsSettings() {
  const result = await db.query<{ config: AnalyticsModuleSettings; updatedAt: string }>(`
    select config, updated_at as "updatedAt"
    from analytics_module_settings
    where id = true
    limit 1
  `)
  const row = result.rows[0]

  if (!row) {
    return defaultAnalyticsSettings
  }

  return {
    ...normalizeAnalyticsSettings(row.config),
    updatedAt: row.updatedAt,
  }
}

analyticsRouter.get('/analysis-schedule', requireAdmin, async (_req, res, next) => {
  try { res.json(await getAnalysisSchedule()) } catch (error) { next(error) }
})
analyticsRouter.put('/analysis-schedule', requireAdmin, async (req, res, next) => {
  try {
    const { enabled, hours } = req.body ?? {}
    if (typeof enabled !== 'boolean' || !Array.isArray(hours) || !hours.length || hours.some((hour) => !Number.isInteger(hour) || hour < 0 || hour > 23)) {
      res.status(400).json({ message: 'Выберите хотя бы один час анализа (0–23)' }); return
    }
    const schedule = { enabled, hours: [...new Set<number>(hours)].sort((a, b) => a - b) }
    await db.query(`insert into analytics_module_settings (id, config, updated_at)
      values (true, $1::jsonb, now()) on conflict (id) do update
      set config = jsonb_set(analytics_module_settings.config, '{analysisSchedule}', $2::jsonb), updated_at = now()`,
      [JSON.stringify({ ...defaultAnalyticsSettings, analysisSchedule: schedule }), JSON.stringify(schedule)])
    res.json(schedule)
  } catch (error) { next(error) }
})

analyticsRouter.get('/settings', async (_req, res, next) => {
  try {
    res.json(await getStoredAnalyticsSettings())
  } catch (error) {
    next(error)
  }
})

analyticsRouter.put('/settings', requireAdmin, async (req, res, next) => {
  try {
    const config = { ...normalizeAnalyticsSettings(req.body), analysisSchedule: await getAnalysisSchedule() }
    const result = await db.query<{ config: AnalyticsModuleSettings; updatedAt: string }>(
      `
        insert into analytics_module_settings (id, config, updated_at)
        values (true, $1::jsonb, now())
        on conflict (id) do update
        set config = excluded.config,
            updated_at = now()
        returning config, updated_at as "updatedAt"
      `,
      [JSON.stringify(config)],
    )
    const row = result.rows[0]

    broadcastRealtime({ type: 'analytics-settings:changed' })
    res.json({
      ...normalizeAnalyticsSettings(row.config),
      updatedAt: row.updatedAt,
    })
  } catch (error) {
    next(error)
  }
})

const handleGetLatestAiAnalysis: RequestHandler = async (_req, res, next) => {
  try {
    res.json(await getLatestStatisticsAiAnalysis())
  } catch (error) {
    next(error)
  }
}

const handleRunAiAnalysis: RequestHandler = async (req, res) => {
  try {
    res.status(202).json(await enqueueStatisticsAi('manual', req.authUser!.id))
  } catch (error) {
    const analysis = error instanceof Error && 'analysis' in error ? (error as Error & { analysis?: unknown }).analysis : null
    broadcastRealtime({ type: 'statistics-ai-analysis:changed' })
    res.status(503).json({
      analysis,
      message: error instanceof Error ? error.message : 'Не удалось выполнить ИИ-анализ',
    })
  }
}

const handleAiStatus: RequestHandler = async (_req, res, next) => {
  try {
    res.json(await getStatisticsAiStatus())
  } catch (error) {
    next(error)
  }
}

analyticsRouter.get('/report-data', async (_req, res, next) => {
  try { res.json(await getReportAnalyticsData()) } catch (error) { next(error) }
})

analyticsRouter.get('/ai-analysis/latest', handleGetLatestAiAnalysis)
analyticsRouter.get('/ai-analysis/status', handleAiStatus)
analyticsRouter.post('/ai-analysis/run', requireAdmin, handleRunAiAnalysis)

analyticsLegacyRouter.get('/ai-analysis/latest', handleGetLatestAiAnalysis)
analyticsLegacyRouter.get('/ai-analysis/status', handleAiStatus)
analyticsLegacyRouter.post('/ai-analysis/run', requireAdmin, handleRunAiAnalysis)
