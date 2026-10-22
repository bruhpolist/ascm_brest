import type { MqttMetricAnalysis, SavedAiReport } from './types'

export function currentAiForecast(metric: MqttMetricAnalysis, report: SavedAiReport | null, now = Date.now()) {
  const forecast = report?.result.forecasts?.find(f => f.metricId === `${metric.topic}/${metric.key}`)
  if (!forecast) return { forecast: null, reason: 'Выполните расширенный ИИ-анализ, чтобы получить отдельный прогноз для показателя.' }
  if (forecast.status === 'unavailable') return { forecast: null, reason: forecast.reason }
  if (!report?.result.forecastWindow) return { forecast: null, reason: 'Для прогноза по истории за последние сутки запустите новый ИИ-анализ.' }
  if (metric.discrete || metric.stale) return { forecast: null, reason: metric.forecast.reason ?? 'Текущие данные недостаточны для прогноза.' }
  if (!forecast.sourceAt || !metric.lastAt || Date.parse(forecast.sourceAt) > Date.parse(metric.lastAt) || forecast.sourceValue == null) return { forecast: null, reason: 'Обновляем историю для сопоставления с сохранённым ИИ-прогнозом.' }
  if (metric.cumulative && metric.lastValue !== null && metric.lastValue < forecast.sourceValue) return { forecast: null, reason: 'После анализа накопительный счётчик снизился. Для нового участка нужен новый прогноз.' }
  if (!forecast.points.length || !forecast.points.some(point => Date.parse(point.time) > now)) return { forecast: null, reason: 'Горизонт сохранённого ИИ-прогноза истёк. Выполните анализ повторно.' }
  return { forecast, reason: null }
}
