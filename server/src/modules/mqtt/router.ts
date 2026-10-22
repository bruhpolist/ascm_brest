import { Router } from 'express'
import { requireAuth, requirePermission } from '../../auth.js'
import { getMetricInventory, saveMetricSettings } from './settings.js'
import { validateMetricSettings } from './limits.js'
import { queueMqttChange } from './updates.js'
import { getDeviceStates, getTelemetryHistory, listMessagePage } from './repository.js'
import { getMqttStatus } from './service.js'
import { historyPeriods, historyRange, type HistoryPeriod } from './telemetry.js'
import { mqttAnalyticsRouter } from './analytics/router.js'

export const mqttRouter = Router()
mqttRouter.use(requireAuth)
mqttRouter.use('/analytics', mqttAnalyticsRouter)
mqttRouter.get('/status', (_req, res) => { res.json(getMqttStatus()) })

mqttRouter.get('/settings', async (_req, res, next) => {
  try { res.json({ metrics: await getMetricInventory() }) } catch (error) { next(error) }
})
mqttRouter.put('/settings', requirePermission('Конфигурации', 'edit'), async (req, res, next) => {
  let settings
  try { settings = validateMetricSettings(req.body?.metrics) }
  catch (error) { res.status(400).json({ message: (error as Error).message }); return }
  try {
    await saveMetricSettings(settings)
    for (const row of settings) queueMqttChange(row.topic, row.topic)
    res.json({ metrics: await getMetricInventory() })
  } catch (error) { next(error) }
})

function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value))
}

mqttRouter.get('/messages', async (req, res, next) => {
  const limit = req.query.limit === undefined ? 50 : Number(req.query.limit)
  const { topic, before, search, from, to } = req.query
  if (!Number.isInteger(limit) || limit < 1 || limit > 200
    || (topic !== undefined && (typeof topic !== 'string' || topic.length > 65535))
    || (search !== undefined && (typeof search !== 'string' || search.length > 200))
    || (before !== undefined && (typeof before !== 'string' || !/^[1-9]\d{0,18}$/.test(before) || BigInt(before) > 9223372036854775807n))
    || (from !== undefined && !validDate(from)) || (to !== undefined && !validDate(to))
    || (typeof from === 'string' && typeof to === 'string' && Date.parse(from) > Date.parse(to))) {
    res.status(400).json({ message: 'Некорректные параметры истории сообщений' })
    return
  }
  try {
    res.json({ ...await listMessagePage({ limit, topic: topic as string | undefined, before: before as string | undefined,
      search: search as string | undefined, from: from as string | undefined, to: to as string | undefined }), status: getMqttStatus() })
  } catch (error) { next(error) }
})

mqttRouter.get('/devices', async (req, res, next) => {
  const { topic } = req.query
  if (topic !== undefined && (typeof topic !== 'string' || !topic || topic.length > 65535)) {
    res.status(400).json({ message: 'Укажите корректный топик устройства' })
    return
  }
  try { res.json({ devices: await getDeviceStates(topic as string | undefined), status: getMqttStatus() }) }
  catch (error) { next(error) }
})

mqttRouter.get('/history', async (req, res, next) => {
  const period = req.query.period ?? 'day'
  const { start, end, topic } = req.query
  if (typeof period !== 'string' || (period !== 'custom' && !Object.hasOwn(historyPeriods, period))
    || (end !== undefined && (!validDate(end) || Date.parse(end) > Date.now() + 1000))
    || (period === 'custom' ? !validDate(start) || !validDate(end) : start !== undefined)
    || (topic !== undefined && typeof topic !== 'string')) {
    res.status(400).json({ message: 'Укажите корректный период или period=custom со start и end в формате ISO' })
    return
  }
  const endDate = end ? new Date(end as string) : new Date()
  const startDate = start ? new Date(start as string) : undefined
  try { historyRange(period as HistoryPeriod, endDate, startDate) }
  catch {
    res.status(400).json({ message: 'Выберите интервал от 1 секунды до 366 дней; начало должно быть раньше конца' })
    return
  }
  try { res.json(await getTelemetryHistory(period as HistoryPeriod, endDate, topic as string | undefined, startDate)) }
  catch (error) { next(error) }
})
