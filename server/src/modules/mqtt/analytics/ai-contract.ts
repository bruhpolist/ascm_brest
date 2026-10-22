import type { MqttAnalysis } from './service.js'
import type { LocationWeather } from './weather.js'

export type Severity = 'critical' | 'warning' | 'info'
export type WeatherFactor = 'temperature' | 'humidity' | 'wind' | 'precipitation' | 'storm'
export type AiWeatherContext = {
  source: 'Open-Meteo'; coLocated: boolean; time: string;
  current: Pick<LocationWeather, 'temperature' | 'apparentTemperature' | 'humidity' | 'windSpeed' | 'pressure' | 'precipitation' | 'thunderstorm' | 'description'>;
  hourly: LocationWeather['hourly']; days: Array<Omit<LocationWeather['days'][number], 'label'>>;
}
export type AiFinding = { origin?: 'rules'; title: string; severity: Severity; metricIds: string[]; evidence: string[]; possibleCauses: string[]; actions: string[]; verification: string }
export type AiForecast = { sourceAt?: string | null; sourceValue?: number | null; metricId: string; status: 'available' | 'unavailable'; reason: string; points: Array<{ time: string; value: number }>; assumptions: string[] }
export type AiWeatherImpact = {
  summary: string;
  systemImpacts: Array<{ title: string; severity: Severity; evidence: string; action: string; metricIds: string[] }>;
  factors: Array<{ factor: WeatherFactor; severity: Severity; assessment: string; action: string; metricIds: string[] }>;
  limitations: string[];
}
export type AiReport = {
  summarySections?: Array<{ title: string; text: string }>;
  forecastWindow?: { period: 'day'; from: string; to: string };
  summary: string; warnings: Array<{ metricId: string | null; severity: Severity; text: string }>; recommendations: string[]; limitations: string[];
  validationNotes?: string[];
  version?: 2; findings?: AiFinding[];
  metricAssessments?: Array<{ origin?: 'rules'; metricId: string; status: 'critical' | 'attention' | 'observing' | 'no_data'; assessment: string }>;
  forecasts?: AiForecast[]; weatherImpact?: AiWeatherImpact | null;
  weatherSource?: { time: string; coLocated: boolean } | null;
}
export class AiFormatError extends Error {
  constructor(public detail = 'invalid_json') { super('ИИ-сервис вернул неполный или некорректный анализ. Повторите запрос позже.'); this.name = 'AiFormatError' }
}
const factors: WeatherFactor[] = ['temperature', 'humidity', 'wind', 'precipitation', 'storm']
const severity = (v: unknown) => ['critical', 'warning', 'info'].includes(String(v))
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 20000
const texts = (v: unknown, min = 0, max = Infinity): v is string[] => Array.isArray(v) && v.length >= min && v.length <= max && v.every(text)
const fail = (detail = 'invalid_structure') => { throw new AiFormatError(detail) }

export function validateAiReport(data: AiReport, ids: Set<string>, analysis?: MqttAnalysis, weather?: AiWeatherContext | null, forecastAnalysis = analysis): AiReport {
  if (!data || !text(data.summary) || !Array.isArray(data.warnings)
    || !texts(data.recommendations) || !texts(data.limitations)
    || !data.warnings.every(w => w && text(w.text) && severity(w.severity) && (w.metricId === null || ids.has(w.metricId)))) fail()
  const base: AiReport = { summary: data.summary, warnings: data.warnings.map(w => ({ metricId: w.metricId, severity: w.severity, text: w.text })), recommendations: data.recommendations, limitations: data.limitations }
  if (data.version !== 2) { if (analysis) fail(); return base } // Read old saved reports; new runs must cover every metric.
  const refs = (v: unknown, min = 0) => texts(v, min, ids.size) && new Set(v).size === v.length && v.every(id => ids.has(id))
  if (!Array.isArray(data.findings) || !data.findings.every(f => f && text(f.title) && severity(f.severity)
    && refs(f.metricIds, 1) && texts(f.evidence, 1) && texts(f.possibleCauses) && texts(f.actions, 1) && text(f.verification))) fail()
  if (!Array.isArray(data.metricAssessments) || data.metricAssessments.length !== ids.size
    || new Set(data.metricAssessments.map(m => m?.metricId)).size !== ids.size
    || !data.metricAssessments.every(m => m && ids.has(m.metricId) && ['critical', 'attention', 'observing', 'no_data'].includes(m.status) && text(m.assessment))) fail('metric_coverage')
  for (const metric of analysis?.metrics ?? []) {
    if (!metric.warnings.some(w => w.code === 'threshold' && w.severity === 'critical')) continue
    const id = `${metric.topic}/${metric.key}`
    if (!data.metricAssessments!.some(m => m.metricId === id && m.status === 'critical')
      || !data.findings!.some(f => f.severity === 'critical' && f.metricIds.includes(id))) fail('critical_coverage')
  }
  if (!Array.isArray(data.forecasts) || data.forecasts.length > ids.size || new Set(data.forecasts.map(f => f?.metricId)).size !== data.forecasts.length) fail()
  for (const forecast of data.forecasts!) {
    if (!forecast || !ids.has(forecast.metricId) || !['available', 'unavailable'].includes(forecast.status) || !text(forecast.reason)
      || !texts(forecast.assumptions) || !Array.isArray(forecast.points) || forecast.points.length > 120) fail()
    if (forecast.status === 'unavailable') { if (forecast.points.length) fail(); continue }
    if (!forecast.points.length) fail()
    const metric = forecastAnalysis?.metrics.find(m => `${m.topic}/${m.key}` === forecast.metricId)
    // A model cannot bypass the same freshness, continuity and discrete-state checks as the statistical forecast.
    if (analysis && (!metric || metric.discrete || metric.stale || !metric.forecast.points.length)) fail()
    let previousTime = forecastAnalysis ? Date.parse(forecastAnalysis.generatedAt) : 0
    let previousValue = metric?.lastValue ?? -Infinity
    for (const point of forecast.points) {
      const time = point && typeof point.time === 'string' ? Date.parse(point.time) : NaN
      if (!Number.isFinite(time) || time <= previousTime || typeof point.value !== 'number' || !Number.isFinite(point.value)) fail()
      if (metric && (time > Date.parse(forecastAnalysis!.generatedAt) + metric.forecast.horizonMinutes * 60000 + 1000 || (metric.cumulative && point.value < previousValue))) fail()
      if (metric?.key === 'battery' || metric?.key === 'humidity') { if (point.value < 0 || point.value > 100) fail() }
      previousTime = time; previousValue = point.value
    }
  }
  if (analysis && !analysis.metrics.filter(m => !m.discrete).every(m => data.forecasts!.some(f => f.metricId === `${m.topic}/${m.key}`))) fail()
  if (weather) {
    const impact = data.weatherImpact
    if (impact === null && data.validationNotes?.some(note => note.startsWith('Погода:'))) { /* Optional section is unavailable, core report stays usable. */ }
    else if (!impact || !text(impact.summary) || !texts(impact.limitations, 1) || !Array.isArray(impact.systemImpacts)
      || impact.systemImpacts.length < 1 || !impact.systemImpacts.every(i => i && text(i.title) && severity(i.severity) && text(i.evidence) && text(i.action) && refs(i.metricIds))
      || !Array.isArray(impact.factors) || impact.factors.length > factors.length || new Set(impact.factors.map(f => f?.factor)).size !== impact.factors.length
      || !impact.factors.every(f => f && factors.includes(f.factor) && severity(f.severity) && text(f.assessment) && text(f.action) && refs(f.metricIds))) fail()
  } else if (analysis && data.weatherImpact !== null) fail()
  return { ...base,
    ...(Array.isArray(data.summarySections) && data.summarySections.length && data.summarySections.every(s => s && text(s.title) && text(s.text)) ? { summarySections: data.summarySections } : {}),
    ...(forecastAnalysis?.period === 'day' ? { forecastWindow: { period: 'day' as const, from: forecastAnalysis.from, to: forecastAnalysis.to } } : {}),
    ...(data.validationNotes?.length ? { validationNotes: data.validationNotes } : {}), version: 2, findings: data.findings, metricAssessments: data.metricAssessments, forecasts: data.forecasts?.map(f => {
      const metric = forecastAnalysis?.metrics.find(m => `${m.topic}/${m.key}` === f.metricId)
      return { metricId: f.metricId, status: f.status, reason: f.reason, points: f.points, assumptions: f.assumptions,
        sourceAt: metric?.lastAt ?? null, sourceValue: metric?.lastValue ?? null }
    }),
    weatherImpact: data.weatherImpact ?? null, weatherSource: weather ? { time: weather.time, coLocated: weather.coLocated } : null }
}

const string = { type: 'string' }
const list = (items: object) => ({ type: 'array', items })
const object = (properties: Record<string, object>) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties })
export function aiReportSchema(ids: string[]) {
  const id = { type: 'string', enum: ids }, refs = list(id), strings = list(string), level = { type: 'string', enum: ['critical', 'warning', 'info'] }
  return object({ version: { type: 'integer', enum: [2] }, summary: string, summarySections: list(object({ title: string, text: string })),
    warnings: list(object({ metricId: { type: ['string', 'null'], enum: [null, ...ids] }, severity: level, text: string })),
    recommendations: strings, limitations: strings,
    findings: list(object({ title: string, severity: level, metricIds: refs, evidence: strings, possibleCauses: strings, actions: strings, verification: string })),
    metricAssessments: list(object({ metricId: id, status: { type: 'string', enum: ['critical', 'attention', 'observing', 'no_data'] }, assessment: string })),
    forecasts: list(object({ metricId: id, status: { type: 'string', enum: ['available', 'unavailable'] }, reason: string,
      points: list(object({ time: string, value: { type: 'number' } })), assumptions: strings })),
    weatherImpact: { anyOf: [{ type: 'null' }, object({ summary: string,
      systemImpacts: list(object({ title: string, severity: level, evidence: string, action: string, metricIds: refs })),
      factors: list(object({ factor: { type: 'string', enum: factors }, severity: level, assessment: string, action: string, metricIds: refs })), limitations: strings,
    })] },
  })
}
