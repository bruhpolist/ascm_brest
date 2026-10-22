import { Router } from 'express'
import { getLocationWeather, parseCoordinates } from './weather.js'
import { analysisPeriods, getMqttAnalysis, type AnalysisOptions, type AnalysisPeriod } from './service.js'
import { runMqttAi } from './ai.js'

export function parseAnalysisOptions(input: Record<string, unknown>): AnalysisOptions {
  const period = input.period ?? 'day'
  const forecastMinutes = Number(input.forecastMinutes ?? 60)
  const topic = input.topic
  if (typeof period !== 'string' || !Object.hasOwn(analysisPeriods, period) || ![15, 30, 60].includes(forecastMinutes)
    || (topic !== undefined && (typeof topic !== 'string' || !topic.startsWith('lora/') || topic.length > 65535))) {
    throw new Error('Укажите период hour/day/week, горизонт 15/30/60 минут и корректный топик устройства')
  }
  return { period: period as AnalysisPeriod, forecastMinutes, ...(typeof topic === 'string' ? { topic } : {}) }
}

export const mqttAnalyticsRouter = Router()
mqttAnalyticsRouter.get('/', async (req, res, next) => {
  let options
  try { options = parseAnalysisOptions(req.query) }
  catch (error) { res.status(400).json({ message: (error as Error).message }); return }
  try { res.json(await getMqttAnalysis(options)) } catch (error) { next(error) }
})
mqttAnalyticsRouter.post('/ai', async (req, res) => {
  if (req.body?.allowExternalProcessing !== true) {
    res.status(400).json({ message: 'Подтвердите передачу агрегированной MQTT-сводки во внешний ИИ-сервис' }); return
  }
  let options
  try { options = parseAnalysisOptions(req.body ?? {}) }
  catch (error) { res.status(400).json({ message: (error as Error).message }); return }
  try { res.json(await runMqttAi(options)) }
  catch (error) { res.status(503).json({ message: error instanceof Error ? error.message : 'ИИ-анализ временно недоступен' }) }
})

mqttAnalyticsRouter.get('/weather', async (req, res) => {
  let coordinates
  try { coordinates = parseCoordinates(req.query) }
  catch (error) { res.status(400).json({ message: (error as Error).message }); return }
  try { res.json(await getLocationWeather(coordinates)) }
  catch { res.status(502).json({ message: 'Не удалось получить актуальные метеоданные. Попробуйте обновить погоду позже.' }) }
})
