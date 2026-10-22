import { AiFormatError, type AiReport, type AiForecast, type AiWeatherContext } from './ai-contract.js'
import type { MqttAnalysis } from './service.js'

export function normalizeAiReport(input: AiReport, analysis: MqttAnalysis, weather: AiWeatherContext | null, completeCoverage = false, forecastAnalysis = analysis): AiReport {
  if (!input || input.version !== 2) return input
  const { validationNotes: _untrusted, ...data } = input
  const notes: string[] = []
  const text = (value: unknown): value is string => typeof value === 'string' && !!value.trim() && value.length <= 20000
  // Model output cannot identify itself as a server-generated factual check.
  if (Array.isArray(data.findings)) data.findings = data.findings.map(f => f && ({ ...f, origin: undefined }))
  if (Array.isArray(data.metricAssessments)) data.metricAssessments = data.metricAssessments.map(m => m && ({ ...m, origin: undefined }))
  const ids = new Set(analysis.metrics.map(m => `${m.topic}/${m.key}`))
  const forecasts = new Map<string, AiForecast>()
  for (const selectedMetric of analysis.metrics) {
    const metric = forecastAnalysis.metrics.find(m => m.topic === selectedMetric.topic && m.key === selectedMetric.key) ?? selectedMetric
    const id = `${metric.topic}/${metric.key}`
    const candidate = (Array.isArray(input.forecasts) ? input.forecasts : []).find(f => f && f.metricId === id)
    if (!candidate && metric.discrete) continue
    let reason: string | null = null
    if (!candidate) reason = 'ИИ не вернул отдельный прогноз для этого показателя.'
    else if (candidate.status !== 'available' && candidate.status !== 'unavailable') reason = 'Не удалось проверить формат прогноза ИИ.'
    else if (!Array.isArray(candidate.points)) reason = 'ИИ не вернул корректные точки прогноза.'
    else if (candidate.status === 'unavailable') reason = candidate.points.length ? 'Числовые точки отклонены: модель указала, что прогноз недоступен.' : null
    else if (metric.discrete || metric.stale || !metric.forecast.points.length) reason = metric.forecast.reason ?? 'Для этого ряда недостаточно свежей непрерывной истории.'
    else {
      let previous = Date.parse(analysis.generatedAt), value = metric.lastValue ?? -Infinity
      if (!candidate.points.length || candidate.points.length > 120) reason = 'ИИ не вернул проверяемый набор точек.'
      for (const point of candidate.points) {
        const time = typeof point?.time === 'string' ? Date.parse(point.time) : NaN
        if (!Number.isFinite(time) || time <= previous || time > Date.parse(analysis.generatedAt) + metric.forecast.horizonMinutes * 60000 + 1000) reason = 'Времена прогноза ИИ выходят за доступный горизонт или нарушают порядок.'
        if (typeof point?.value !== 'number' || !Number.isFinite(point.value) || metric.cumulative && point.value < value
          || ['battery','humidity'].includes(metric.key) && (point.value < 0 || point.value > 100)) reason = 'Значения прогноза ИИ не прошли проверку шкалы или накопительного счётчика.'
        previous = time; value = point?.value
      }
    }
    if (reason) {
      forecasts.set(id, { metricId: id, status: 'unavailable', reason, points: [], assumptions: [] })
      notes.push(`Прогноз «${metric.label}»: ${reason}`)
    } else if (candidate) forecasts.set(id, { ...candidate, assumptions: Array.isArray(candidate.assumptions) ? candidate.assumptions.filter(text) : [], reason: text(candidate.reason) ? candidate.reason : 'Оценка модели по переданной истории.' })
  }
  let weatherImpact = input.weatherImpact ?? null
  if (!weather) weatherImpact = null
  else {
    const validRefs = (refs: unknown) => Array.isArray(refs) && new Set(refs).size === refs.length && refs.every(id => typeof id === 'string' && ids.has(id))
    const impact = weatherImpact
    if (!impact || !text(impact.summary) || !Array.isArray(impact.systemImpacts) || !Array.isArray(impact.factors) || !Array.isArray(impact.limitations)) {
      weatherImpact = null; notes.push('Погода: отдельный раздел ответа недоступен. Выводы по MQTT сохранены.')
    } else {
      const systemImpacts = impact.systemImpacts.filter(i => i && text(i.title) && text(i.evidence) && text(i.action) && ['critical','warning','info'].includes(i.severity) && validRefs(i.metricIds))
      const factors = [...new Map(impact.factors.filter(f => f && ['temperature','humidity','wind','precipitation','storm'].includes(f.factor) && text(f.assessment) && text(f.action) && ['critical','warning','info'].includes(f.severity) && validRefs(f.metricIds)).map(f => [f.factor, f])).values()]
      if (!systemImpacts.length) { weatherImpact = null; notes.push('Погода: модель не вернула проверяемую оценку влияния на систему.') }
      else {
        weatherImpact = { ...impact, systemImpacts, factors, limitations: impact.limitations.filter(text).length ? impact.limitations.filter(text) : ['Нет совместной истории погоды и MQTT для доказательства причинной связи.'] }
        if (factors.length < 5) notes.push('Погода: часть факторов не оценена моделью; отсутствующие выводы не подставлялись.')
      }
    }
  }
  if (!completeCoverage) return { ...data, forecasts: [...forecasts.values()], weatherImpact, ...(notes.length ? { validationNotes: notes } : {}) }
  if (!Array.isArray(data.metricAssessments) || !Array.isArray(data.findings) || !data.metricAssessments.length && !data.findings.length) throw new AiFormatError('missing_core_analysis')
  const assessments = new Map(data.metricAssessments.filter(m => m && ids.has(m.metricId) && typeof m.assessment === 'string' && m.assessment.trim() && ['critical','attention','observing','no_data'].includes(m.status)).map(m => [m.metricId, m]))
  const findings = [...data.findings]
  for (const metric of analysis.metrics) {
    const id = `${metric.topic}/${metric.key}`
    const critical = metric.warnings.find(w => w.code === 'threshold' && w.severity === 'critical')
    if (!assessments.has(id) || critical && assessments.get(id)?.status !== 'critical') {
      assessments.set(id, { origin: 'rules', metricId: id, status: critical ? 'critical' : !metric.sampleCount ? 'no_data' : metric.stale ? 'attention' : 'observing',
        assessment: critical?.message ?? (metric.sampleCount ? 'Показания получены. Индивидуальная оценка ИИ отсутствует; состояние оборудования не подтверждено.' : 'В выбранном периоде нет обычных публикаций.') })
      notes.push(`Показатель «${metric.label}»: вместо отсутствующей оценки ИИ показана проверка по данным.`)
    }
    if (critical && !findings.some(f => f?.severity === 'critical' && f.metricIds?.includes(id))) {
      findings.push({ origin: 'rules', title: `${metric.label}: достигнут настроенный порог`, severity: 'critical', metricIds: [id], evidence: [critical.message], possibleCauses: [],
        actions: ['Сверить показание с первоисточником и проверить условия измерения.'], verification: 'Сопоставить следующие обычные публикации с настроенным порогом.' })
      notes.push(`Порог «${metric.label}»: добавлена автоматическая проверка, не вывод ИИ.`)
    }
  }
  return { ...data, metricAssessments: [...assessments.values()], findings, forecasts: [...forecasts.values()], weatherImpact, ...(notes.length ? { validationNotes: notes } : {}) }
}
