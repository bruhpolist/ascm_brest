import { Agent } from 'undici'
import { detailedRecentReports, summarizeReportHistory, reportThresholdFindings } from './analysis-history.js'
import { analysisPartKey, postgresAnalysisPartStore, type AnalysisPartStore } from './analysis-parts.js'
import { config, isCloudflareAiConfigured, isOpenRouterAiConfigured } from '../../config.js'
import { db } from '../../db.js'
import { buildReportTelemetry, normalizeDeviceAssessments, reportTrend } from './equipment-analysis.js'

// AbortSignal enforces the full analysis deadline; remove Undici's shorter transport defaults.
const cloudflareDispatcher = new Agent({ headersTimeout: 0, bodyTimeout: 0 })

type AnalysisTrigger = 'manual' | 'scheduled'

type AnalysisWarning = {
  actions?: string[]
  active?: boolean
  description?: string
  equipment?: string
  externalKey?: string
  location?: string
  severity?: string
  time?: string
  title?: string
}

type AnalysisResult = {
  modelsUsed?: string[]
  processing?: Record<string, unknown>
  dataQuality?: unknown[]
  loadForecast?: Record<string, unknown>
  repairs?: Record<string, unknown>
  risks?: Record<string, unknown>
  schemaVersion?: string
  status?: string
  summary?: Record<string, unknown>
  telemetry?: Record<string, unknown>
  warnings?: {
    resolve?: Array<{ externalKey?: string; reason?: string } | string>
    upsert?: AnalysisWarning[]
  }
}

type ForecastPoint = {
  actual: number | null
  forecast: number | null
  time: string
}

type ForecastPeriod = 'hour' | 'day' | 'week' | 'month'

type DailyReportRow = {
  current: number | null
  deviceId: string | null
  deviceName: string
  deviceStatus: string
  deviceType: string
  inventoryNumber: string
  metrics: Record<string, number | string | boolean | null>
  power: number | null
  substationCode: string
  substationName: string
  temperature: number | null
  voltage: number | null
}

type AnalysisInput = Awaited<ReturnType<typeof getAnalysisInput>>

type AnalysisRouting = { skipCloudflare: boolean; models: Set<string> }
class AiOutputTooLarge extends Error {}
type CachedAnalysisPart = { kind: 'result'; analysis: AnalysisResult; models: string[] } | { kind: 'split' }

class AiProviderError extends Error {
  constructor(message: string, readonly status: number, readonly code?: number) { super(message) }
  get canRetryFormat() { return this.status === 400 && this.code !== 4006 }
}

type EquipmentAnalysisAttempt = {
  compact: boolean
  model: string
  name: string
  responseFormat: boolean
  tiny?: boolean
}

function formatMinskDate(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Minsk',
    year: 'numeric',
  }).format(date)
}

function formatMinskTime(date = new Date()) {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Minsk',
  }).format(date)
}

function isValidSeverity(value: unknown): value is 'critical' | 'warning' | 'info' {
  return value === 'critical' || value === 'warning' || value === 'info'
}

function normalizeText(value: unknown, fallback: string, maxLength = 1000) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return (trimmed || fallback).slice(0, maxLength)
}

function normalizeArray(value: unknown) {
  return Array.isArray(value) ? value : []
}

function normalizePriority(value: unknown) {
  const text = normalizeText(value, 'Средний', 80)
  if (['Срочно', 'Высокий', 'Средний'].includes(text)) return text
  if (text === 'Критический') return 'Срочно'
  return 'Средний'
}

function normalizeTractionSubstation(value: unknown) {
  const text = normalizeText(value, '', 220)
  const match = /(?:ТП|TP|ПС|PS)\s*[№#-]?\s*(\d+)/i.exec(text)
  if (!match) return ''

  const number = Number(match[1])
  return number >= 1 && number <= 8 ? `ТП №${number}` : ''
}

function hasForbiddenWaterDomain(value: unknown) {
  return /насос|рчв|кнс|расход|уровень воды|датчик давления|давление на выходе|кпа|дд-\d|рм-\d|(?:^|\s)нс[-\s№]?\d/i.test(
    normalizeText(value, '', 1000),
  )
}

function isKnownTractionEquipment(value: unknown) {
  const text = normalizeText(value, '', 220)
  return /^(?:ЛВ|МВ)\s*\d\b/i.test(text)
    || /^А\s*[1-3]\b/i.test(text)
    || /^(?:ЗВ|ПЗШ)\b/i.test(text)
    || /^ТП\s*№?\s*[1-8]\b/i.test(text)
}

function isAllowedTractionAnalyticsItem(...values: unknown[]) {
  const joined = values.map((value) => normalizeText(value, '', 500)).join(' ')
  return !hasForbiddenWaterDomain(joined)
    && Boolean(normalizeTractionSubstation(joined))
    && values.some(isKnownTractionEquipment)
}

function normalizeRiskLevel(value: unknown) {
  const text = normalizeText(value, '', 40).toLowerCase()
  if (text.includes('critical') || text.includes('крит')) return 'critical'
  if (text.includes('high') || text.includes('выс')) return 'high'
  if (text.includes('low') || text.includes('низ')) return 'low'
  return 'medium'
}

function normalizeWarnings(value: unknown): AnalysisResult['warnings'] {
  const source = value && typeof value === 'object' ? value as { resolve?: unknown; upsert?: unknown } : {}

  return {
    resolve: normalizeArray(source.resolve).map((item) => (
      typeof item === 'string' ? { externalKey: item } : item as { externalKey?: string; reason?: string }
    )),
    upsert: normalizeArray(source.upsert).map((item, index) => {
      const warning = item && typeof item === 'object' ? item as AnalysisWarning : {}
      const externalKey = normalizeText(warning.externalKey, `ai-warning-${index}`, 220)
      const location = normalizeTractionSubstation(`${warning.location ?? ''} ${warning.equipment ?? ''} ${warning.description ?? ''}`)

      return {
        actions: normalizeArray(warning.actions).map((action) => normalizeText(action, '', 120)).filter(Boolean),
        active: warning.active !== false,
        description: normalizeText(warning.description, 'ИИ-анализ выявил отклонение.', 1200),
        equipment: normalizeText(warning.equipment, 'Оборудование не определено', 220),
        externalKey,
        id: externalKey,
        location: location || normalizeText(warning.location, 'Локация не определена', 220),
        severity: isValidSeverity(warning.severity) ? warning.severity : 'info',
        time: normalizeText(warning.time, formatMinskTime(), 20),
        title: normalizeText(warning.title, 'Предупреждение ИИ-анализа', 220),
      }
    }).filter((warning) => isAllowedTractionAnalyticsItem(warning.equipment, warning.location, warning.description, warning.title)),
  }
}

function normalizeRisks(value: unknown) {
  const risks = value && typeof value === 'object'
    ? value as { distribution?: unknown; equipment?: unknown; factors?: unknown; metrics?: unknown; recommendations?: unknown }
    : {}
  const rawMetrics = normalizeArray(risks.metrics)
  const metricTexts = rawMetrics.filter((metric): metric is string => typeof metric === 'string')
  const metricObjects = rawMetrics
    .filter((metric) => metric && typeof metric === 'object')
    .map((metric) => metric as Record<string, unknown>)
  const equipmentItems = normalizeArray(risks.equipment)
    .filter((item) => {
      if (item && typeof item === 'object') {
        const risk = item as Record<string, unknown>
        return isAllowedTractionAnalyticsItem(risk.name, risk.location, risk.type, normalizeArray(risk.factors).join(' '))
      }

      return isAllowedTractionAnalyticsItem(item)
    })
  const distribution = normalizeArray(risks.distribution)
    .map((item) => item && typeof item === 'object' ? item as Record<string, unknown> : null)
    .filter(Boolean)
    .map((item) => ({
      color: normalizeText(item?.color, '', 20),
      label: normalizeText(item?.label, 'Риск', 80),
      value: typeof item?.value === 'number' ? item.value : Number(item?.value ?? 0),
    }))
    .filter((item) => item.value > 0)
  const factors = normalizeArray(risks.factors)
    .map((item) => item && typeof item === 'object' ? item as Record<string, unknown> : null)
    .filter(Boolean)
    .map((item) => ({
      label: normalizeText(item?.label, 'Фактор', 80),
      value: typeof item?.value === 'number' ? item.value : Number(item?.value ?? 0),
    }))
    .filter((item) => item.value > 0)

  return {
    distribution,
    equipment: equipmentItems.map((item, index) => {
      if (item && typeof item === 'object') {
        const risk = item as Record<string, unknown>
        return {
          factors: normalizeArray(risk.factors).map((factor) => normalizeText(factor, '', 120)).filter(Boolean),
          failureProbability: 'Не рассчитана',
          id: normalizeText(risk.id, `ai-risk-${normalizeText(risk.location, '', 50)}-${normalizeText(risk.name, String(index), 50)}`, 120),
          level: normalizeRiskLevel(risk.level),
          location: normalizeTractionSubstation(risk.location) || normalizeText(risk.location, 'Локация не определена', 220),
          name: normalizeText(risk.name, `Оборудование ${index + 1}`, 220),
          plannedRepair: normalizeText(risk.plannedRepair, 'Не запланирован', 220),
          riskIndex: typeof risk.riskIndex === 'number' ? risk.riskIndex : Number(risk.riskIndex ?? 50),
          type: normalizeText(risk.type, 'Оборудование', 120),
        }
      }

      const text = normalizeText(item, `Оборудование ${index + 1}`, 220)
      const match = /^(.+?)\s*\((.+?)\)$/.exec(text)
      const location = normalizeTractionSubstation(match?.[2] ?? text) || 'Локация не определена'

      return {
        factors: metricTexts.slice(index, index + 2).length ? metricTexts.slice(index, index + 2) : ['Фактор определен ИИ-анализом'],
        failureProbability: 'Не рассчитана',
        id: `ai-risk-equipment-${index}`,
        level: index < 2 ? 'high' : 'medium',
        location,
        name: match?.[1] ?? text,
        plannedRepair: 'По рекомендации ИИ',
        riskIndex: Math.max(45, 82 - index * 7),
        type: 'Оборудование',
      }
    }),
    factors,
    metrics: [
      {
        hint: metricTexts[0] ?? 'По результатам ИИ-анализа',
        id: 'overall-risk',
        tone: metricTexts.some((metric) => /крит|critical|превыш/i.test(metric)) ? 'red' : 'orange',
        value: metricTexts.some((metric) => /крит|critical/i.test(metric)) ? 'Критический' : 'Высокий',
      },
      {
        hint: 'По списку оборудования ИИ',
        id: 'critical-equipment',
        value: String(Math.min(9, equipmentItems.length)),
      },
    ].map((metric) => ({
      ...metric,
      ...(metricObjects.find((item) => item.id === metric.id) ?? {}),
    })),
    recommendations: normalizeArray(risks.recommendations)
      .map((item) => normalizeText(item, '', 500))
      .filter((item) => item && isAllowedTractionAnalyticsItem(item)),
  }
}

function normalizeRepairs(value: unknown) {
  const repairs = value && typeof value === 'object'
    ? value as { proposedRepairs?: unknown; recommendations?: unknown }
    : {}
  const proposedRepairs = normalizeArray(repairs.proposedRepairs)
    .filter((item) => {
      const repair = item && typeof item === 'object' ? item as Record<string, unknown> : {}
      return isAllowedTractionAnalyticsItem(repair.equipment, repair.substation, repair.reason, repair.impact)
    })
  const recommendations = normalizeArray(repairs.recommendations)
    .filter((item) => isAllowedTractionAnalyticsItem(item))

  return {
    proposedRepairs,
    recommendations: proposedRepairs.length
      ? proposedRepairs.map((item, index) => {
        const repair = item && typeof item === 'object' ? item as Record<string, unknown> : {}

        return {
          date: normalizeText(repair.date, 'Дата не определена', 40),
          effect: 'Предложение ИИ. Состав работ, дату и ожидаемый эффект необходимо согласовать.',
          equipment: normalizeText(repair.equipment, `Оборудование ${index + 1}`, 160),
          id: `ai-repair-${normalizeText(repair.substation, '', 50)}-${index}`,
          priority: normalizePriority(repair.priority),
          reason: normalizeText(repair.reason, 'Рекомендация ИИ-анализа', 500),
          time: normalizeText(repair.time, 'Время не определено', 80),
        }
      })
      : recommendations.map((item, index) => ({
        date: 'По плану',
        effect: 'Предложение требует согласования.',
        equipment: normalizeText(item, `Рекомендация ${index + 1}`, 160),
        id: `ai-repair-recommendation-${index}`,
        priority: 'Средний',
        reason: normalizeText(item, 'Рекомендация ИИ-анализа', 500),
        time: 'По согласованию',
      })),
  }
}

function normalizeLoadForecast(value: unknown, input: AnalysisInput) {
  const forecast = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const baseline = buildBaselineLoadForecast(input)
  const keys = { hour: 'forecastHour', day: 'forecastDay', week: 'forecastWeek', month: 'forecastMonth' } as const
  const rawStations = normalizeArray(forecast.substations) as Array<Record<string, unknown>>
  const numeric = (value: unknown) => value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null
  const substations = baseline.substations.map(station => {
    const item = rawStations.find(item => normalizeTractionSubstation(item.name) === station.name)
    const stationDevices = input.reports[0]?.rows.filter(device => device.substationCode === station.name) ?? []
    const trend = (days: number) => {
      const values = stationDevices.map(device => reportTrend(input.reports, device.inventoryNumber, 'power', days))
      return values.length && values.every(value => value != null) ? roundLoad(values.reduce<number>((total, value) => total + (value ?? 0), 0)) : null
    }
    const suppliedSources = item?.periodSources as Partial<Record<ForecastPeriod, string>> | undefined
    const daysAhead = { hour: 1 / 24, day: 1, week: 7, month: 30 }
    const estimates = (Object.entries(keys) as Array<[ForecastPeriod, typeof keys[ForecastPeriod]]>).map(([period, key]) => {
      const provided = numeric(item?.[key])
      const previousSource = suppliedSources?.[period] ?? item?.forecastSource
      const fromAi = provided != null && previousSource !== 'report-trend'
      return { key, period, value: fromAi ? provided : trend(daysAhead[period]), source: fromAi ? 'ai' : 'report-trend' }
    })
    const forecasts = Object.fromEntries(estimates.map(({ key, value }) => [key, value])) as Record<typeof keys[ForecastPeriod], number | null>
    const periodSources = Object.fromEntries(estimates.map(({ period, source }) => [period, source])) as Record<ForecastPeriod, string>
    return { ...station, ...forecasts, periodSources,
      forecastSource: periodSources.day,
      risk: item ? normalizeText(item.risk, 'Нет оценки', 40) : 'Нет оценки',
      factors: normalizeArray(item?.factors).map(item => normalizeText(item, '', 160)).filter(Boolean),
    }
  })
  const periodSources: Partial<Record<ForecastPeriod, string>> = {}
  const periodSeries = Object.fromEntries(Object.entries(baseline.periodSeries).map(([period, { history, future }]) => {
    const values = substations.map(station => station[keys[period as ForecastPeriod]])
    const total = values.length && values.every(value => value != null)
      ? values.reduce<number>((sum, value) => sum + (value ?? 0), 0) : null
    if (total == null) return [period, history]
    const anchor = history.at(-1)
    if (anchor?.actual == null) return [period, history]
    periodSources[period as ForecastPeriod] = substations.every(station => station.periodSources[period as ForecastPeriod] === 'ai') ? 'ai' : 'report-trend'
    const current = anchor.actual
    return [period, [
      ...history.slice(0, -1), { ...anchor, forecast: current },
      ...future.map((time, index) => ({
        time, actual: null, forecast: roundLoad(current + (total - current) * (index + 1) / future.length),
      })),
    ]]
  })) as Record<ForecastPeriod, ForecastPoint[]>
  return {
    periodSeries, periodSources, series: periodSeries.day, substations,
    source: substations.some(station => station.forecastDay != null) ? substations.some(station => station.forecastSource === 'report-trend') ? 'report-trend-with-ai-assessment' : 'ai-station-projections' : 'unavailable',
    insight: { title: 'Оценочный прогноз нагрузки', description: 'Прогноз строится по оценкам ИИ; при отсутствии чисел используется линейный тренд минимум трёх отчётов. Пунктир соединяет последний отчёт с оценкой на конец горизонта.' },
  }
}

function normalizeSummary(value: unknown, warnings: AnalysisResult['warnings'], risks: ReturnType<typeof normalizeRisks>, input: AnalysisInput) {
  const summary = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const baseline = buildBaselineLoadForecast(input)
  const latestRows = input.reports[0]?.rows ?? []
  const feederRows = latestRows.filter((row) => /^ЛВ\s*\d/i.test(row.deviceName))
  const summaryRows = feederRows.length ? feederRows : latestRows
  const totalFeeders = summaryRows.length
  const activeFeeders = summaryRows.filter((row) => !/offline|disabled|fault|alarm/i.test(row.deviceStatus)).length
  const currentTemperatureC = average(latestRows.map((row) => row.temperature))
  const levels = ['low', 'medium', 'high', 'critical']
  const assessedRisk = risks.equipment.reduce((level, item) => levels.indexOf(item.level) > levels.indexOf(level) ? item.level : level, 'low')
  const criticalWarnings = warnings?.upsert?.some(item => item.severity === 'critical')
  const overallRisk = criticalWarnings ? 'critical' : assessedRisk
  const indices = risks.equipment.map(item => item.riskIndex).filter(Number.isFinite)
  const riskIndex = Math.max(overallRisk === 'critical' ? 80 : overallRisk === 'high' ? 60 : overallRisk === 'medium' ? 30 : 0, ...indices)

  return {
    activeFeeders,
    currentLoadMw: baseline.currentLoadMw,
    currentTemperatureC,
    headline: normalizeText(summary.headline, risks.recommendations[0] ?? 'ИИ-анализ выявил отклонения и рекомендации', 220),
    loadTrendPercent: baseline.trendPercent,
    overallRisk,
    riskIndex: Math.min(100, riskIndex),
    totalFeeders,
  }
}

export function normalizeAnalysis(raw: unknown, input: AnalysisInput): AnalysisResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('ИИ вернул пустой или некорректный JSON')
  }

  const analysis = raw as AnalysisResult
  const warnings = normalizeWarnings(analysis.warnings)
  const devices = input.reports[0]?.rows ?? []
  const telemetry = buildReportTelemetry(input.reports, analysis.telemetry?.deviceAnalyses)
  const authoritativeRisks = telemetry.deviceAnalyses.filter(item => item.source === 'ai' && item.level !== 'low').map(item => {
    const device = devices.find(device => device.inventoryNumber === item.inventoryNumber)!
    return { ...item, id: device.inventoryNumber, name: device.deviceName, location: device.substationCode,
      type: device.deviceType, plannedRepair: 'Требует согласования', riskIndex: item.riskIndex ?? 0 }
  })
  const risks = normalizeRisks({ ...(analysis.risks ?? {}), equipment: telemetry.deviceAnalyses.some(item => item.source === 'ai') ? authoritativeRisks : analysis.risks?.equipment })
  const riskEquipment = risks.equipment as Array<Record<string, unknown>>
  const assessedEquipment = telemetry.deviceAnalyses.filter(item => item.source === 'ai')
  const distributionEquipment = assessedEquipment.length ? assessedEquipment : riskEquipment
  const levelCounts = {
    critical: distributionEquipment.filter((item) => item.level === 'critical').length,
    high: distributionEquipment.filter((item) => item.level === 'high').length,
    low: distributionEquipment.filter((item) => item.level === 'low').length,
    medium: distributionEquipment.filter((item) => item.level === 'medium').length,
  }
  {
    risks.distribution = [
      { color: '#ef4444', label: 'Критический', value: levelCounts.critical },
      { color: '#f97316', label: 'Высокий', value: levelCounts.high },
      { color: '#eab308', label: 'Средний', value: levelCounts.medium },
      { color: '#22c55e', label: 'Низкий', value: levelCounts.low },
    ].filter((item) => item.value > 0)
  }
  {
    const factorGroups = [
      { label: 'Температура', pattern: /темп/i },
      { label: 'Перегрузка', pattern: /перегруз|нагруз/i },
      { label: 'Ток', pattern: /ток|\bа\b/i },
      { label: 'Мощность', pattern: /мощн|\bмвт\b/i },
      { label: 'Аварийное состояние', pattern: /авар|alarm|fault/i },
      { label: 'Недоступность', pattern: /отключ|недоступ|offline/i },
      { label: 'Износ', pattern: /износ|возраст|изоляц/i },
    ]
    risks.factors = factorGroups.map((group) => {
      const matched = riskEquipment.filter((item) => normalizeArray(item.factors).some((factor) => group.pattern.test(normalizeText(factor, '', 200))))
      const value = matched.length
        ? Math.round(matched.reduce((total, item) => total + Number(item.riskIndex ?? 0), 0) / matched.length)
        : 0
      return { label: group.label, value }
    }).filter((item) => item.value > 0)

  }

  risks.metrics = risks.metrics.map((metric) => {
    if (metric.id === 'critical-equipment') {
      return { ...metric, hint: 'По списку оборудования ИИ', value: String(levelCounts.critical) }
    }
    return metric
  })
  risks.metrics.push(
    { id: 'max-failure', hint: 'Нет статистической модели отказов', tone: 'orange', value: 'Не рассчитана' },
    { id: 'incidents-30', hint: 'По журналу за 30 дней до даты отчёта', tone: 'orange', value: String(input.incidents?.length ?? 0) },
  )
  const summary = normalizeSummary(analysis.summary, warnings, risks, input)
  risks.metrics = risks.metrics.map((metric) => metric.id === 'overall-risk'
    ? {
      ...metric,
      hint: `Индекс: ${summary.riskIndex}/100`,
      tone: summary.overallRisk === 'critical' || summary.overallRisk === 'high' ? 'red' : 'orange',
      value: summary.overallRisk === 'critical'
        ? 'Критический'
        : summary.overallRisk === 'high' ? 'Высокий' : summary.overallRisk === 'low' ? 'Низкий' : 'Средний',
    }
    : metric)

  return {
    modelsUsed: analysis.modelsUsed,
    processing: analysis.processing,
    dataQuality: [
      { level: 'info', message: `Отчёт за ${input.periodEnd}; приборов ${devices.length}, оценено ИИ ${telemetry.deviceAnalyses.filter(item => item.source === 'ai').length}.` },
      ...(input.periodEnd < formatMinskDate() ? [{ level: 'warning', code: 'source-report-age', message: `Последний готовый отчёт — ${input.periodEnd}. ИИ анализирует эти показания. Чтобы обновить исходные данные, завершите новый ежедневный отчёт.` }] : []),
      ...(input.reports[0]?.completionStatus !== 'ready' ? [{ level: 'warning', message: 'Последний отчёт не завершён.' }] : []),
    ],
    loadForecast: normalizeLoadForecast(analysis.loadForecast, input),
    repairs: normalizeRepairs(analysis.repairs),
    risks,
    schemaVersion: normalizeText(analysis.schemaVersion, 'ai-statistics-analysis.v1', 80),
    status: normalizeText(analysis.status, 'ok', 40),
    summary,
    telemetry,
    warnings,
  }
}

function stripJsonFences(content: string) {
  return content
    .trim()
    .replace(/^```(?:json|JSON)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
}

function repairJsonLikeContent(content: string) {
  return content
    .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_match, value: string) => `"${value.replace(/"/g, '\\"')}"`)
    .replace(/([{,]\s*)([A-Za-z_$][\w$-]*)(\s*:)/g, '$1"$2"$3')
    .replace(/,\s*([}\]])/g, '$1')
}

function tryParseJsonCandidate(candidate: string) {
  try {
    return JSON.parse(candidate) as unknown
  } catch {
    return JSON.parse(repairJsonLikeContent(candidate)) as unknown
  }
}

function findJsonObjectCandidates(content: string) {
  const candidates: string[] = []

  for (let startIndex = 0; startIndex < content.length; startIndex += 1) {
    if (content[startIndex] !== '{') continue

    let depth = 0
    let isEscaped = false
    let isInString = false

    for (let index = startIndex; index < content.length; index += 1) {
      const char = content[index]

      if (isEscaped) {
        isEscaped = false
        continue
      }

      if (char === '\\') {
        isEscaped = true
        continue
      }

      if (char === '"') {
        isInString = !isInString
        continue
      }

      if (isInString) continue

      if (char === '{') depth += 1
      if (char === '}') depth -= 1

      if (depth === 0) {
        candidates.push(content.slice(startIndex, index + 1))
        break
      }
    }
  }

  return candidates.sort((left, right) => right.length - left.length)
}

function extractJson(content: string) {
  const trimmed = stripJsonFences(content)
  const fencedMatch = /```(?:json|JSON)?\s*([\s\S]*?)```/.exec(content)
  if (fencedMatch?.[1]) {
    return extractJson(fencedMatch[1])
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    return tryParseJsonCandidate(trimmed)
  }

  const candidates = findJsonObjectCandidates(trimmed)
  for (const candidate of candidates) {
    try {
      return tryParseJsonCandidate(candidate)
    } catch {
      // Try the next balanced object from the response.
    }
  }

  if (trimmed.includes('{')) {
    throw new Error('ИИ-сервис вернул обрыв JSON без закрывающей скобки')
  }

  if (/^(the user wants|we need|i need|first,? let|let'?s|нам нужно|пользователь хочет)/i.test(trimmed)) {
    throw new Error('ИИ-сервис вернул reasoning-only ответ вместо JSON')
  }

  throw new Error('ИИ-сервис не вернул JSON')
}

function getMessageContent(content: unknown) {
  if (typeof content === 'string') return content

  if (content && typeof content === 'object' && !Array.isArray(content)) {
    return JSON.stringify(content)
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part && typeof part.text === 'string') return part.text
        if (part && typeof part === 'object' && 'content' in part && typeof part.content === 'string') return part.content
        return ''
      })
      .join('')
  }

  return ''
}

function average(values: Array<number | null>) {
  const numbers = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  if (numbers.length === 0) return null
  return Number((numbers.reduce((sum, value) => sum + value, 0) / numbers.length).toFixed(2))
}

function max(values: Array<number | null>) {
  const numbers = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  if (numbers.length === 0) return null
  return Number(Math.max(...numbers).toFixed(2))
}

function sum(values: Array<number | null>) {
  const numbers = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  return Number(numbers.reduce((total, value) => total + value, 0).toFixed(2))
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}

function roundLoad(value: number) {
  return Number(Math.max(0, value).toFixed(2))
}

function addMinskMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000)
}

function formatChartTime(date: Date, withDate = false) {
  return new Intl.DateTimeFormat('ru-RU', {
    ...(withDate ? { day: '2-digit', month: '2-digit' } : {}),
    hour: withDate ? undefined : '2-digit',
    minute: withDate ? undefined : '2-digit',
    timeZone: 'Europe/Minsk',
  }).format(date)
}

function getReportTotalPower(report: AnalysisInput['reports'][number] | undefined) {
  return sum(report?.rows.map((row) => row.power) ?? [])
}

function buildBaselineLoadForecast(input: AnalysisInput) {
  const latestReport = input.reports[0]
  const latestLoad = getReportTotalPower(latestReport)
  const previousLoad = getReportTotalPower(input.reports[1])
  const rawTrend = previousLoad > 0 ? ((latestLoad - previousLoad) / previousLoad) * 100 : 0
  const trendPercent = Number(clamp(rawTrend, -30, 30).toFixed(2))
  const anchor = new Date(`${input.periodEnd}T${latestReport?.hourlyLoad?.length ? '23' : '20'}:00:00+03:00`)
  const reports = new Map(input.reports.map(report => [report.reportDate, report]))
  const dailyPoint = (date: Date): ForecastPoint => {
    const report = reports.get(formatMinskDate(date))
    const powers = report?.rows.map(row => row.power) ?? []
    return { time: formatChartTime(date, true), actual: powers.some(value => value != null) ? sum(powers) : null, forecast: null }
  }
  const hourLabel = (date: Date) => `${formatChartTime(date, true)} ${formatChartTime(date)}`
  const shortHistory = (hours: number): ForecastPoint[] => {
    if (!latestReport) return []
    const observations = Array.from({ length: hours + 1 }, (_, index) => {
      const date = addMinskMinutes(anchor, (index - hours) * 60)
      if (index === hours && !latestReport.hourlyLoad?.length) return dailyPoint(date)
      const hour = Number(formatMinskTime(date).split(':')[0])
      return { time: hourLabel(date), actual: reports.get(formatMinskDate(date))?.hourlyLoad?.[hour] ?? null, forecast: null }
    })
    const first = observations.findIndex(point => point.actual != null)
    return first < 0 ? [] : observations.slice(first)

  }
  const dailyHistory = (days: number) => latestReport
    ? Array.from({ length: days }, (_, index) => dailyPoint(addMinskMinutes(anchor, (index - days + 1) * 1440)))
    : []
  const futureLabels = (count: number, step: number, withDate = false) => Array.from(
    { length: count }, (_, index) => {
      const date = addMinskMinutes(anchor, (index + 1) * step)
      return withDate ? formatChartTime(date, true) : hourLabel(date)
    },
  )
  const periodSeries = {
    hour: { history: shortHistory(1), future: futureLabels(6, 10) },
    day: { history: shortHistory(24), future: futureLabels(8, 180) },
    week: { history: dailyHistory(7), future: futureLabels(7, 1440, true) },
    month: { history: dailyHistory(30), future: futureLabels(30, 1440, true) },
  }

  const substationLoads = new Map<string, number>()
  for (const row of latestReport?.rows ?? []) {
    substationLoads.set(row.substationCode, roundLoad((substationLoads.get(row.substationCode) ?? 0) + (row.power ?? 0)))
  }

  return {
    currentLoadMw: roundLoad(latestLoad),
    periodSeries,
    substations: Array.from(substationLoads, ([name, current]) => ({
      current, id: `forecast-${name.replace(/\s+/g, '-').toLowerCase()}`, name,
    })),
    trendPercent,
  }
}

export function compactAnalysisInput(input: AnalysisInput, maxAnomalies = 20, tiny = false) {
  // Preserve all observations locally; only the most recent three calendar days are verbose in the prompt.
  const sourceReports = detailedRecentReports(input.reports, input.periodEnd)
  const reports = input.reports.map(report => ({ reportDate: report.reportDate, source: report.source,
    rowsCount: report.rows.length, totalPower: report.rows.some(row => row.power != null) ? sum(report.rows.map(row => row.power)) : null,
    maxTemperature: report.rows.some(row => row.temperature != null) ? max(report.rows.map(row => row.temperature)) : null }))
  void maxAnomalies
  void tiny

  return {
    generatedAt: input.generatedAt,
    latestDevices: (input.reports[0]?.rows ?? []).map((row) => ({
      inventoryNumber: row.inventoryNumber,
      deviceName: row.deviceName,
      deviceType: row.deviceType,
      deviceStatus: row.deviceStatus,
      substationCode: row.substationCode,
      current: row.current,
      voltage: row.voltage,
      temperature: row.temperature,
      power: row.power,
      // Standard metrics are already present above. Preserve every custom metric.
      metrics: Object.fromEntries(Object.entries(row.metrics).filter(([key, value]) => {
        const standard = { 'device-current': row.current, 'device-voltage': row.voltage,
          'device-temperature': row.temperature, 'device-power': row.power }
        return !(key in standard) || standard[key as keyof typeof standard] !== value
      })),
    })),
    deviceHistory: sourceReports.map(report => ({ reportDate: report.reportDate, completionStatus: report.completionStatus, source: report.source,
      devices: report.rows.map(row => ({ inventoryNumber: row.inventoryNumber, deviceStatus: row.deviceStatus,
        current: row.current, voltage: row.voltage, temperature: row.temperature, power: row.power, metrics: row.metrics })),
    })),
    historySummary: summarizeReportHistory(input.reports, input.periodEnd),
    weekSummary: summarizeReportHistory(input.reports.filter(report => Date.parse(report.reportDate) >= Date.parse(input.periodEnd) - 6 * 86400000), input.periodEnd, true),
    thresholdFindings: reportThresholdFindings(input.reports, input.thresholds),
    incidents: input.incidents,
    weather: input.weather,
    periodEnd: input.periodEnd,
    periodStart: input.periodStart,
    repairs: input.repairs,
    reports,
    thresholds: input.thresholds,
    existingWarningRefs: input.warnings.filter((warning) => warning.active !== false).map((warning) => ({
      externalKey: warning.externalKey,
      equipment: warning.equipment,
      location: warning.location,
      severity: warning.severity,
    })),

  }
}


async function getAnalyticsIncidents(periodEnd: string) {
  const result = await db.query<{
    id: string; equipment: string; substation: string | null; title: string; date: string
    severity: string; status: string; demo: boolean
  }>(`
    select a.id, coalesce(d.name, a.device_label, 'Не указано') as equipment, s.code as substation,
      a.title, a.occurred_at as date, a.priority as severity, a.status,
      a.external_key like 'demo-report-incident:%' as demo
    from alarms a
    left join devices d on d.id = a.device_id
    left join substations s on s.id = d.substation_id
    where a.occurred_at >= (($1::date - 29)::timestamp at time zone 'Europe/Minsk')
      and a.occurred_at < (($1::date + 1)::timestamp at time zone 'Europe/Minsk')
    order by a.occurred_at desc, a.id
  `, [periodEnd])
  return result.rows
}

async function getAnalysisWeather(periodEnd: string) {
  const today = Date.parse(formatMinskDate())
  const ageDays = (today - Date.parse(periodEnd)) / 86400000
  if (ageDays < 0 || ageDays > 29) return undefined

  const params = new URLSearchParams({
    latitude: '52.0976', longitude: '23.7341', timezone: 'Europe/Minsk',
    wind_speed_unit: 'ms',
    daily: 'temperature_2m_min,temperature_2m_max,precipitation_sum,wind_speed_10m_max',
    past_days: String(ageDays), forecast_days: '7',
  })
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) return undefined
    const { daily } = await response.json() as { daily?: {
      time?: string[]; temperature_2m_min?: number[]; temperature_2m_max?: number[]
      precipitation_sum?: number[]; wind_speed_10m_max?: number[]
    } }
    return daily?.time?.slice(0, 8).map((date, index) => ({
      date, source: 'Open-Meteo, Брест',
      minC: daily.temperature_2m_min?.[index], maxC: daily.temperature_2m_max?.[index],
      precipitationMm: daily.precipitation_sum?.[index], maxWindMs: daily.wind_speed_10m_max?.[index],
    }))
  } catch {
    return undefined
  }
}

async function getAnalysisInput(referenceDate?: string | Date) {
  const referenceDateValue = referenceDate ? formatMinskDate(new Date(referenceDate)) : undefined
  const reportsResult = await db.query<{
    completionStatus: string
    current: string | null
    deviceId: string | null
    deviceName: string
    deviceStatus: string
    deviceType: string
    inventoryNumber: string
    hourlyLoad: number[] | null
    source: string
    metrics: Record<string, unknown> | null
    power: string | null
    reportDate: string
    substationCode: string
    substationName: string
    temperature: string | null
    voltage: string | null
  }>(`
    select
      dr.report_date::text as "reportDate",
      dr.completion_status as "completionStatus",
      dr.source,
      case when dr.source = 'demo' then dr.demo_hourly_load end as "hourlyLoad",
      drr.device_id::text as "deviceId",
      drr.inventory_number as "inventoryNumber",
      drr.device_name as "deviceName",
      drr.device_type as "deviceType",
      drr.device_status as "deviceStatus",
      drr.substation_code as "substationCode",
      drr.substation_name as "substationName",
      drr.temperature::text as temperature,
      drr.voltage::text as voltage,
      drr.current_value::text as current,
      drr.power::text as power,
      drr.metrics as metrics
    from daily_reports dr
    join daily_report_rows drr on drr.report_id = dr.id
    where dr.report_date between coalesce($1::date, (
      select max(latest.report_date) from daily_reports latest
      where latest.completion_status = 'ready'
        and latest.report_date <= (now() at time zone 'Europe/Minsk')::date
        and exists (select 1 from daily_report_rows where report_id = latest.id)
    )) - 29 and coalesce($1::date, (now() at time zone 'Europe/Minsk')::date)
      and dr.completion_status = 'ready'
    order by dr.report_date desc, drr.substation_code, drr.inventory_number
  `, [referenceDateValue ?? null])

  const reportsByDate = new Map<string, { completionStatus: string; hourlyLoad?: number[]; source: string; reportDate: string; rows: DailyReportRow[] }>()

  for (const row of reportsResult.rows) {
    const report = reportsByDate.get(row.reportDate) ?? {
      completionStatus: row.completionStatus,
      hourlyLoad: row.hourlyLoad ?? undefined,
      source: row.source,
      reportDate: row.reportDate,
      rows: [],
    }

    report.rows.push({
      current: row.current == null ? null : Number(row.current),
      deviceId: row.deviceId,
      deviceName: row.deviceName,
      deviceStatus: row.deviceStatus,
      deviceType: row.deviceType,
      inventoryNumber: row.inventoryNumber,
      metrics: normalizeReportMetrics(row.metrics),
      power: row.power == null ? null : Number(row.power),
      substationCode: row.substationCode,
      substationName: row.substationName,
      temperature: row.temperature == null ? null : Number(row.temperature),
      voltage: row.voltage == null ? null : Number(row.voltage),
    })

    reportsByDate.set(row.reportDate, report)
  }

  const thresholdsResult = await db.query(`
    select id, title, payload
    from configuration_data_sections
    where id in ('statistics_device_metric_thresholds', 'statistics_substation_metric_thresholds')
    order by sort_order
  `)

  const warningsResult = await db.query(`
    select external_key as "externalKey", severity, title, event_time as "time", description, equipment, location, actions, active
    from warnings
    where active = true
    order by updated_at desc
  `)

  const repairsResult = await db.query(`
    select substation, equipment, repair_type as "repairType", planned_date::text as date, start_time::text as "startTime",
      end_time::text as "endTime", priority, reason, impact, status
    from repairs
    where planned_date between $1::date - 29 and $1::date + 30 or status = 'in-progress'
    order by planned_date desc, start_time desc
  `, [Array.from(reportsByDate.keys())[0] ?? referenceDateValue ?? formatMinskDate()])

  const reports = Array.from(reportsByDate.values())
  const periodEnd = reports[0]?.reportDate ?? formatMinskDate()
  const periodStart = reports.at(-1)?.reportDate ?? periodEnd

  return {
    generatedAt: referenceDateValue ? `${referenceDateValue}T20:00:00+03:00` : new Date().toISOString(),
    periodEnd,
    periodStart,
    incidents: await getAnalyticsIncidents(periodEnd),
    weather: undefined as Awaited<ReturnType<typeof getAnalysisWeather>>,
    repairs: repairsResult.rows,
    reports,
    thresholds: thresholdsResult.rows,
    warnings: warningsResult.rows,
  }
}

function normalizeReportMetrics(metrics: unknown): Record<string, number | string | boolean | null> {
  if (!metrics || typeof metrics !== 'object' || Array.isArray(metrics)) return {}

  return Object.fromEntries(
    Object.entries(metrics as Record<string, unknown>)
      .filter(([key]) => key.trim().length > 0)
      .map(([key, value]) => {
        if (value == null || typeof value === 'number' || typeof value === 'boolean') return [key, value]
        if (typeof value === 'string') {
          const trimmed = value.trim()
          const normalizedNumber = Number(trimmed.replace(',', '.'))
          return [key, trimmed !== '' && Number.isFinite(normalizedNumber) ? normalizedNumber : trimmed]
        }

        return [key, String(value)]
      }),
  )
}

async function requestEquipmentAnalysisAttempt(input: AnalysisInput, attempt: EquipmentAnalysisAttempt, timeoutMs: number, provider: 'cloudflare' | 'openrouter' = 'cloudflare', routing?: AnalysisRouting) {
  const devices = input.reports[0]?.rows ?? []
  const payload = compactAnalysisInput(input, 32, false)
  const numeric = { type: ['number', 'null'] }
  const strings = { type: 'array', items: { type: 'string', maxLength: 120 }, maxItems: 3 }
  const deviceSchema = { type: 'object', additionalProperties: false,
    properties: {
      assessment: { type: 'string', minLength: 1, maxLength: 160 }, level: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
      riskIndex: { type: 'number', minimum: 0, maximum: 100 }, factors: strings, recommendations: { ...strings, minItems: 1, maxItems: 2 },
      forecast: { type: 'object', additionalProperties: false, properties: { powerDay: numeric, temperatureDay: numeric, explanation: { type: 'string', minLength: 1, maxLength: 160 } }, required: ['powerDay', 'temperatureDay', 'explanation'] },
      repairNeeded: { type: 'boolean' },
    }, required: ['assessment', 'level', 'riskIndex', 'factors', 'recommendations', 'forecast', 'repairNeeded'],
  }
  const schema = { type: 'object', additionalProperties: false, properties: {
    devices: { type: 'object', additionalProperties: false, properties: Object.fromEntries(devices.map(device => [device.inventoryNumber, deviceSchema])), required: devices.map(device => device.inventoryNumber) },
    stationForecast: { type: 'object', additionalProperties: false,
      properties: { forecastHour: numeric, forecastDay: numeric, forecastWeek: numeric, forecastMonth: numeric, explanation: { type: 'string', minLength: 1, maxLength: 160 } },
      required: ['forecastHour', 'forecastDay', 'forecastWeek', 'forecastMonth', 'explanation'],
    },
  }, required: ['devices', 'stationForecast'] }
  const openrouter = provider === 'openrouter'
  const endpoint = openrouter ? 'https://openrouter.ai/api/v1/chat/completions'
    : `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(config.cloudflareAccountId)}/ai/v1/chat/completions`
  const response = await fetch(endpoint, {
    method: 'POST', headers: { Authorization: `Bearer ${openrouter ? config.openrouterApiKey : config.cloudflareApiToken}`, 'Content-Type': 'application/json' },
    dispatcher: cloudflareDispatcher,
    signal: AbortSignal.timeout(timeoutMs), body: JSON.stringify({
      model: attempt.model, ...(openrouter ? { max_tokens: 8192, reasoning: { enabled: false }, provider: { max_price: { prompt: 0, completion: 0 } } } : { max_completion_tokens: 8192 }), temperature: 0.1, stream: false,
      ...(attempt.responseFormat ? { response_format: { type: 'json_schema', json_schema: openrouter ? { name: 'equipment_analysis', strict: true, schema } : schema } } : {}),
      messages: [
        { role: 'system', content: [
          'Analyze traction substation equipment from daily reports. Return only JSON matching the provided schema. All human-readable text MUST be Russian.',
          'Use relevant dated incidents and Brest weather as context when supplied. Reports marked demo and demo incidents are synthetic and are not evidence of real-world failure. Use a nominal rating only when a report metric is explicitly labelled as nominal and its unit matches. Match custom metric IDs to their configuration card titles. Configured threshold ranges are not equipment ratings.',
          'Evaluate EVERY inventory number, including healthy equipment. Detailed deviceHistory covers the latest 3 calendar days; use weekSummary and historySummary for longer dated trends, peaks, status changes, missing values and all custom metrics. A summary constant means all recorded values were identical. In thresholdFindings, checkedMetrics without a finding were within range for all known observations; a null latest means no measurement. Use server thresholdFindings and configured thresholds. Do not copy previous warnings or invent measurements, thresholds, failure probabilities or nominal capacities.',
          'Offline equipment can be a planned reserve, so offline alone is not proof of failure. Alarm/fault must be reflected as critical. Explain observed deviations and missing data.',
          'For each device: assessment (short sentence), level, riskIndex (0..29 low, 30..59 medium, 60..79 high, 80..100 critical; heuristic severity, NOT failure probability), factors (up to 3), recommendations (1-2 concise actions), forecast (powerDay,temperatureDay,explanation), repairNeeded.',
          'Predict power and temperature for 24 hours only if history supports it; otherwise use null and explain why. Future values are estimates, never facts. Do not predict a failure probability.',
          'stationForecast estimates the SUM of power for ONLY the supplied latestDevices (this is part of a substation). Return forecastHour,forecastDay,forecastWeek,forecastMonth or null if unsupported, plus explanation.',
          'Dates refer to periodEnd, not today. Keep text concise, <=120 characters per recommendation. No reasoning prose, only the final JSON.',
          ...(attempt.responseFormat ? [] : ['JSON schema:', JSON.stringify(schema)]),
        ].join('\n') },
        { role: 'user', content: `Исходные данные для анализа:\n${JSON.stringify(payload)}\nВерни devices с ОБЯЗАТЕЛЬНЫМИ ключами: ${devices.map(device => device.inventoryNumber).join(', ')}. Оцени каждый прибор, включая исправные. Также верни stationForecast. Никаких других разделов.` },
      ],
    }),
  } as RequestInit & { dispatcher: Agent })
  const data = await response.json().catch(() => null) as { model?: string; success?: boolean; errors?: Array<{ message?: string; code?: number }>; error?: { message?: string; code?: number }; choices?: Array<{ finish_reason?: string; message?: { content?: unknown } }> } | null
  if (!response.ok || data?.success === false || data?.error) throw new AiProviderError(data?.error?.message || data?.errors?.map(item => item.message).join('; ') || `${provider} HTTP ${response.status}`, response.status, data?.error?.code ?? data?.errors?.[0]?.code)
  const choice = data?.choices?.[0]
  if (choice?.finish_reason === 'length') throw new AiOutputTooLarge(`ИИ-сервис обрезал ответ по лимиту токенов (${provider}:${data?.model || attempt.model})`)
  const parsed = extractJson(getMessageContent(choice?.message?.content)) as { devices?: Record<string, unknown>; stationForecast?: Record<string, unknown> }
  if (!parsed?.devices || typeof parsed.devices !== 'object' || Array.isArray(parsed.devices) || !parsed.stationForecast) throw new Error('ИИ не вернула оценки приборов и прогноз')
  const rawAssessments = Object.entries(parsed.devices).map(([inventoryNumber, value]) => ({ ...(value && typeof value === 'object' ? value : {}), inventoryNumber }))
  const assessments = normalizeDeviceAssessments(rawAssessments, devices)
  if (assessments.some(item => item.source !== 'ai')) throw new Error('ИИ не оценила все приборы группы')
  if (assessments.some(item => !item.recommendations.length)) throw new Error('ИИ не дала рекомендации каждому прибору')
  const keys = new Set(devices.map(device => device.inventoryNumber))
  if (Object.keys(parsed.devices).some(key => !keys.has(key))) throw new Error('ИИ вернула неизвестный прибор')
  for (const raw of Object.values(parsed.devices)) {
    const item = raw as Record<string, unknown>
    const forecast = item.forecast as Record<string, unknown> | undefined
    if (!['low', 'medium', 'high', 'critical'].includes(String(item.level)) || typeof item.riskIndex !== 'number' || !Number.isFinite(item.riskIndex)
      || !Array.isArray(item.factors) || typeof item.repairNeeded !== 'boolean' || !forecast || typeof forecast.explanation !== 'string' || !forecast.explanation.trim()
      || !['powerDay', 'temperatureDay'].every(key => forecast[key] === null || typeof forecast[key] === 'number' && Number.isFinite(forecast[key]))) {
      throw new Error('ИИ вернула неполную оценку прибора')
    }
  }
  if (typeof parsed.stationForecast.explanation !== 'string' || !parsed.stationForecast.explanation.trim()
    || !['forecastHour', 'forecastDay', 'forecastWeek', 'forecastMonth'].every(key => parsed.stationForecast![key] === null || typeof parsed.stationForecast![key] === 'number' && Number.isFinite(parsed.stationForecast![key]))) {
    throw new Error('ИИ вернула неполный прогноз подстанции')
  }
  const usedModel = `${provider}:${data?.model || attempt.model}`
  routing?.models.add(usedModel)
  const elevated = assessments.filter(item => item.level !== 'low')
  const station = devices[0]?.substationCode
  return { ...normalizeAnalysis({
    summary: { headline: `Анализ ${station}` },
    telemetry: { deviceAnalyses: assessments },
    risks: { recommendations: elevated.flatMap(item => item.recommendations.map(text => `${devices.find(device => device.inventoryNumber === item.inventoryNumber)!.deviceName} (${station}): ${text}`)) },
    warnings: { upsert: elevated.map(item => {
      const device = devices.find(device => device.inventoryNumber === item.inventoryNumber)!
      return { externalKey: `ai-device-${device.inventoryNumber}`, equipment: device.deviceName, location: station,
        severity: item.level === 'critical' ? 'critical' : 'warning', title: item.assessment,
        description: item.factors.join('; ') || item.assessment, actions: item.recommendations, active: true }
    }), resolve: assessments.filter(item => item.level === 'low').map(item => ({ externalKey: `ai-device-${item.inventoryNumber}`, reason: 'По новому анализу отклонений не выявлено' })) },
    repairs: { proposedRepairs: rawAssessments.filter(item => 'repairNeeded' in item && item.repairNeeded === true).map(item => {
      const device = devices.find(device => device.inventoryNumber === item.inventoryNumber)
      const assessment = assessments.find(assessment => assessment.inventoryNumber === item.inventoryNumber)
      return device && assessment ? { substation: station, equipment: device.deviceName, repairType: 'Осмотр и диагностика', date: '', time: '', priority: assessment.level === 'critical' ? 'Срочно' : 'Высокий', reason: assessment.recommendations.join('; '), impact: 'Требует согласования диспетчером', status: 'proposed' } : null
    }).filter(Boolean) },
    loadForecast: { substations: [{ name: station, ...parsed.stationForecast, factors: [normalizeText(parsed.stationForecast.explanation, 'Оценка по истории отчётов', 200)], risk: elevated.some(item => item.level === 'critical') ? 'Критический' : elevated.length ? 'Высокий' : 'Низкий' }] },
  }, input), modelsUsed: [usedModel] }
}

export async function requestCloudflareAnalysis(input: AnalysisInput, routing?: AnalysisRouting) {
  if (!isCloudflareAiConfigured()) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID (или CLOUDFLARE_APP_ID) и CLOUDFLARE_API_TOKEN не заданы')
  }

  const model = config.cloudflareModel
  const attempts: EquipmentAnalysisAttempt[] = [
    { compact: true, model, name: `${model}:compact-json-mode`, responseFormat: true },
    { compact: true, model, name: `${model}:compact-plain`, responseFormat: false },
  ]
  const errors: string[] = []
  const deadline = Date.now() + config.cloudflareTimeoutMs

  for (const attempt of attempts) {
    try {
      const remaining = deadline - Date.now()
      if (remaining <= 0) break
      // Keep both format attempts within a single overall deadline.
      return await requestEquipmentAnalysisAttempt(input, attempt, remaining, 'cloudflare', routing)
    } catch (error) {
      if (error instanceof AiOutputTooLarge) throw error
      const message = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
        ? 'Cloudflare не ответил за отведённое время'
        : error instanceof Error ? error.message : 'неизвестная ошибка'
      errors.push(`${attempt.name}: ${message}`)
      if (error instanceof AiProviderError && !error.canRetryFormat) break
      if (error instanceof Error && ['TimeoutError', 'AbortError', 'TypeError'].includes(error.name)) break
    }
  }

  throw new Error(`ИИ-сервис не вернул пригодный анализ: ${errors.join(' | ')}`)
}

async function requestAnalysisWithFallback(input: AnalysisInput, routing: AnalysisRouting) {
  let cloudflareError = ''
  if (!routing.skipCloudflare && isCloudflareAiConfigured()) {
    try { return await requestCloudflareAnalysis(input, routing) }
    catch (error) {
      if (error instanceof AiOutputTooLarge) throw error
      cloudflareError = error instanceof Error ? error.message : 'Ошибка Cloudflare'
      // Once a provider fails, keep the remaining batches of this run on the reserve.
      routing.skipCloudflare = true
    }
  }
  if (!isOpenRouterAiConfigured()) throw new Error(cloudflareError || 'OPENROUTER_API_KEY не задан, Cloudflare недоступен')
  if (config.openrouterModel !== 'openrouter/free' && !config.openrouterModel.endsWith(':free')) {
    throw new Error('Для бесплатного резерва OPENROUTER_MODEL должен быть openrouter/free или моделью :free')
  }
  const errors = cloudflareError ? [cloudflareError] : []
  const deadline = Date.now() + config.openrouterTimeoutMs
  for (const responseFormat of [true, false]) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    try {
      return await requestEquipmentAnalysisAttempt(input, { compact: true, model: config.openrouterModel, name: 'OpenRouter', responseFormat }, remaining, 'openrouter', routing)
    } catch (error) {
      if (error instanceof AiOutputTooLarge) throw error
      errors.push(`OpenRouter: ${error instanceof Error ? error.message : 'Ошибка анализа'}`)
      if (error instanceof AiProviderError && !error.canRetryFormat) break
      if (error instanceof Error && ['TimeoutError', 'AbortError', 'TypeError'].includes(error.name)) break
    }
  }
  throw new Error(errors.join(' | ') || 'OpenRouter не ответил за отведённое время')
}

export async function requestStationAnalyses(input: AnalysisInput, store?: AnalysisPartStore<CachedAnalysisPart>) {
  const routing: AnalysisRouting = { skipCloudflare: !isCloudflareAiConfigured(), models: new Set() }
  const stations = Array.from(new Set(input.reports[0]?.rows.map(row => row.substationCode) ?? []))
  const batches = stations.flatMap(station => {
    const devices = input.reports[0].rows.filter(row => row.substationCode === station)
    return Array.from({ length: Math.ceil(devices.length / 6) }, (_, index) => devices.slice(index * 6, index * 6 + 6))
  })
  let reusedParts = 0, generatedParts = 0, splitBatches = 0
  async function processBatch(devices: DailyReportRow[]): Promise<AnalysisResult[]> {
    const station = devices[0].substationCode
    const ids = new Set(devices.map(device => device.inventoryNumber))
    const stationInput = { ...input,
      reports: input.reports.map(report => ({ ...report, rows: report.rows.filter(row => ids.has(row.inventoryNumber)) })),
      incidents: input.incidents?.filter(item => !item.substation || item.substation === station),
      warnings: input.warnings.filter(item => normalizeTractionSubstation(item.location) === station && !item.externalKey?.startsWith('ai-device-')),
      repairs: input.repairs.filter(item => normalizeTractionSubstation(item.substation) === station),
    }
    const key = analysisPartKey({ version: 'equipment-parts.v2', input: stationInput,
      providers: [isCloudflareAiConfigured() ? config.cloudflareModel : null, isOpenRouterAiConfigured() ? config.openrouterModel : null] })
    const cached = await store?.load(key)
    if (cached?.kind === 'result') {
      const assessments = normalizeDeviceAssessments(cached.analysis.telemetry?.deviceAnalyses, devices)
      if (assessments.every(item => item.source === 'ai' && item.recommendations.length)) {
        cached.models.forEach(model => routing.models.add(model)); reusedParts++
        return [cached.analysis]
      }
    }
    const split = async () => {
      splitBatches++
      const middle = Math.ceil(devices.length / 2)
      // Sequential children keep the global maximum of two in-flight model requests.
      const left = await processBatch(devices.slice(0, middle))
      const right = await processBatch(devices.slice(middle))
      return [...left, ...right]
    }
    if (cached?.kind === 'split' && devices.length > 1) return split()
    try {
      const analysis = await requestAnalysisWithFallback(stationInput, routing)
      await store?.save(key, { kind: 'result', analysis, models: analysis.modelsUsed ?? [] })
      generatedParts++
      return [analysis]
    } catch (error) {
      if (error instanceof AiOutputTooLarge && devices.length > 1) {
        await store?.save(key, { kind: 'split' })
        return split()
      }
      throw new Error(`${station} (${devices.map(device => device.inventoryNumber).join(', ')}): ${error instanceof Error ? error.message : 'Ошибка анализа'}`)
    }
  }
  const results: AnalysisResult[] = []
  for (let offset = 0; offset < batches.length; offset += 2) {
    // Wait for both parts before failing so successful work is durably saved first.
    const group = await Promise.allSettled(batches.slice(offset, offset + 2).map(processBatch))
    for (const part of group) if (part.status === 'fulfilled') results.push(...part.value)
    const failures = group.filter((part): part is PromiseRejectedResult => part.status === 'rejected')
    if (failures.length) throw new Error(failures.map(part => String(part.reason?.message ?? part.reason)).join(' | ')
      + (store ? '. Готовые части сохранены; повторный запуск использует их при неизменных исходных данных.' : ''))
  }
  const assessedIds = results.flatMap(result => normalizeArray(result.telemetry?.deviceAnalyses) as Array<{ inventoryNumber: string; source?: string }>)
    .filter(item => item.source === 'ai').map(item => item.inventoryNumber)
  const expectedIds = input.reports[0]?.rows.map(row => row.inventoryNumber) ?? []
  if (assessedIds.length !== expectedIds.length || new Set(assessedIds).size !== expectedIds.length || expectedIds.some(id => !assessedIds.includes(id))) {
    throw new Error('Анализ неполон: отсутствуют или повторяются оценки приборов')
  }
  const forecastKeys = ['forecastHour', 'forecastDay', 'forecastWeek', 'forecastMonth']
  const forecastStations = stations.map(station => {
    const parts = results.flatMap(result => normalizeArray(result.loadForecast?.substations) as Array<Record<string, unknown>>).filter(item => item.name === station)
    const periodSources = Object.fromEntries(['hour', 'day', 'week', 'month'].map(period => [
      period, parts.every(item => (item.periodSources as Record<string, string> | undefined)?.[period] === 'ai') ? 'ai' : 'report-trend',
    ]))
    return { name: station, periodSources, forecastSource: parts.some(item => item.forecastSource === 'report-trend') ? 'report-trend' : 'ai', ...Object.fromEntries(forecastKeys.map(key => [key, parts.length && parts.every(item => typeof item[key] === 'number') ? parts.reduce((total, item) => total + Number(item[key]), 0) : null])),
      risk: parts.some(item => item.risk === 'Критический') ? 'Критический' : parts.some(item => item.risk === 'Высокий') ? 'Высокий' : parts.some(item => item.risk === 'Средний') ? 'Средний' : parts.length ? 'Низкий' : 'Нет оценки',
      factors: Array.from(new Set(parts.flatMap(item => normalizeArray(item.factors)))),
    }
  })
  const warnings = results.flatMap(result => result.warnings?.upsert ?? [])
  const analysis = normalizeAnalysis({
    summary: { headline: `Анализ ${stations.length} подстанций и ${input.reports[0]?.rows.length ?? 0} приборов` },
    telemetry: { deviceAnalyses: results.flatMap(result => normalizeArray(result.telemetry?.deviceAnalyses)) },
    risks: { equipment: results.flatMap(result => normalizeArray(result.risks?.equipment)),
      recommendations: Array.from(new Set(results.flatMap(result => normalizeArray(result.risks?.recommendations)))) },
    warnings: { upsert: Array.from(new Map(warnings.map(warning => [warning.externalKey, warning])).values()), resolve: results.flatMap(result => result.warnings?.resolve ?? []) },
    repairs: { proposedRepairs: results.flatMap(result => normalizeArray(result.repairs?.proposedRepairs)), recommendations: results.flatMap(result => normalizeArray(result.repairs?.recommendations)) },
    loadForecast: { substations: forecastStations },
  }, input)
  return { ...analysis, modelsUsed: Array.from(routing.models),
    processing: { version: 'equipment-parts.v2', detailedHistoryDays: 3, totalHistoryReports: input.reports.length, reusedParts, generatedParts, splitBatches,
      coverage: { devices: expectedIds.length, assessed: assessedIds.length, sections: ['overview', 'telemetry', 'risks', 'loadForecast', 'repairs', 'warnings'] } },
  }
}

async function applyAnalysis(analysis: AnalysisResult) {
  await db.query(`
    update warnings
    set active = false,
        resolved_at = coalesce(resolved_at, now()),
        updated_at = now()
    where active = true
      and (
        location ~* '(^|\\s)НС[-\\s№]?[0-9]'
        or equipment ~* '(насос|РЧВ|КНС|датчик давления|расходомер|ДД-[0-9]|РМ-[0-9])'
        or description ~* '(уровень воды|давление на выходе|расход воды|кПа)'
      )
  `)

  const warnings = analysis.warnings?.upsert ?? []

  for (const warning of warnings) {
    const externalKey = normalizeText(warning.externalKey, '', 220)
    if (!externalKey) continue

    const severity = isValidSeverity(warning.severity) ? warning.severity : 'info'
    const actions = Array.isArray(warning.actions)
      ? warning.actions.map((action) => normalizeText(action, '', 120)).filter(Boolean).slice(0, 6)
      : []

    await db.query(
      `
        insert into warnings (external_key, severity, title, event_time, description, equipment, location, actions, active, resolved_at, updated_at)
        values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, case when $9 = false then now() else null end, now())
        on conflict (external_key) do update
        set severity = excluded.severity,
            title = excluded.title,
            event_time = excluded.event_time,
            description = excluded.description,
            equipment = excluded.equipment,
            location = excluded.location,
            actions = excluded.actions,
            active = excluded.active,
            resolved_at = case when excluded.active = false then coalesce(warnings.resolved_at, now()) else null end,
            updated_at = now()
      `,
      [
        externalKey,
        severity,
        normalizeText(warning.title, 'Предупреждение ИИ-анализа', 220),
        normalizeText(warning.time, formatMinskTime(), 20),
        normalizeText(warning.description, 'ИИ-анализ выявил отклонение по статистике.', 1200),
        normalizeText(warning.equipment, 'Оборудование не определено', 220),
        normalizeText(warning.location, 'Локация не определена', 220),
        JSON.stringify(actions),
        warning.active !== false,
      ],
    )
  }

  for (const resolvedWarning of analysis.warnings?.resolve ?? []) {
    const externalKey = normalizeText(
      typeof resolvedWarning === 'string' ? resolvedWarning : resolvedWarning.externalKey,
      '',
      220,
    )
    if (!externalKey) continue

    await db.query(
      `
        update warnings
        set active = false,
            resolved_at = coalesce(resolved_at, now()),
            updated_at = now()
        where external_key = $1
      `,
      [externalKey],
    )
  }
}

async function saveStatisticsAiSnapshot(analysisId: string, input: AnalysisInput, analysis: AnalysisResult) {
  await db.query(
    `
      insert into statistics_ai_snapshots (
        analysis_id,
        period_start,
        period_end,
        summary,
        warnings,
        risks,
        repairs,
        load_forecast,
        telemetry,
        data_quality,
        raw_payload
      )
      values ($1::uuid, $2::date, $3::date, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb)
      on conflict (analysis_id) do update
      set summary = excluded.summary,
          warnings = excluded.warnings,
          risks = excluded.risks,
          repairs = excluded.repairs,
          load_forecast = excluded.load_forecast,
          telemetry = excluded.telemetry,
          data_quality = excluded.data_quality,
          raw_payload = excluded.raw_payload,
          created_at = now()
    `,
    [
      analysisId,
      input.periodStart,
      input.periodEnd,
      JSON.stringify(analysis.summary ?? {}),
      JSON.stringify(analysis.warnings ?? { resolve: [], upsert: [] }),
      JSON.stringify(analysis.risks ?? { equipment: [], metrics: [], recommendations: [] }),
      JSON.stringify(analysis.repairs ?? { proposedRepairs: [], recommendations: [] }),
      JSON.stringify(analysis.loadForecast ?? {}),
      JSON.stringify(analysis.telemetry ?? {}),
      JSON.stringify(analysis.dataQuality ?? []),
      JSON.stringify(analysis),
    ],
  )
}

export async function runStatisticsAiAnalysis(triggerType: AnalysisTrigger, userId: string | null = null) {
  const input = await getAnalysisInput()
  if (!input.reports.length) throw new Error('Нет строк ежедневных отчётов за последние 30 дней. Заполните отчёт для анализа.')

  input.weather = await getAnalysisWeather(input.periodEnd)

  const analysisRow = await db.query<{ id: string }>(
    `
      insert into statistics_ai_analyses (period_start, period_end, status, model, trigger_type, request_payload, created_by)
      values ($1::date, $2::date, 'running', $3, $4, $5::jsonb, $6::uuid)
      returning id
    `,
    [input.periodStart, input.periodEnd, config.cloudflareModel, triggerType, JSON.stringify(input), userId],
  )
  const analysisId = analysisRow.rows[0].id

  try {
    const analysis = await requestStationAnalyses(input, postgresAnalysisPartStore<CachedAnalysisPart>())
    await applyAnalysis(analysis)
    await saveStatisticsAiSnapshot(analysisId, input, analysis)

    const result = await db.query(
      `
        update statistics_ai_analyses
        set status = 'completed',
            model = $3,
            response_payload = $2::jsonb,
            completed_at = now()
        where id = $1
        returning id, period_start::text as "periodStart", period_end::text as "periodEnd", status, model, trigger_type as "triggerType",
          response_payload as "responsePayload", error_message as "errorMessage", created_at as "createdAt", completed_at as "completedAt"
      `,
      [analysisId, JSON.stringify(analysis), analysis.modelsUsed.join(' + ')],
    )

    return result.rows[0]
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось выполнить ИИ-анализ'
    const result = await db.query(
      `
        update statistics_ai_analyses
        set status = 'failed',
            error_message = $2,
            completed_at = now()
        where id = $1
        returning id, period_start::text as "periodStart", period_end::text as "periodEnd", status, model, trigger_type as "triggerType",
          response_payload as "responsePayload", error_message as "errorMessage", created_at as "createdAt", completed_at as "completedAt"
      `,
      [analysisId, message],
    )

    throw Object.assign(new Error(message), { analysis: result.rows[0] })
  }
}

export async function getReportAnalyticsData() {
  const input = await getAnalysisInput()
  return {
    ...buildReportTelemetry(input.reports, []),
    incidents: input.incidents,
    loadForecast: normalizeLoadForecast(undefined, input),
    demoHourly: input.reports.slice(0, 2).some(report => Boolean(report.hourlyLoad?.length)),
  }
}

export async function getLatestStatisticsAiAnalysis() {
  const result = await db.query(
    `
      select
        a.id,
        a.period_start::text as "periodStart",
        a.period_end::text as "periodEnd",
        a.status,
        a.model,
        a.trigger_type as "triggerType",
        a.response_payload as "responsePayload",
        a.error_message as "errorMessage",
        a.created_at as "createdAt",
        a.completed_at as "completedAt",
        s.id as "snapshotId",
        s.summary,
        s.warnings,
        s.risks,
        s.repairs,
        s.load_forecast as "loadForecast",
        s.telemetry,
        s.data_quality as "dataQuality"
      from statistics_ai_analyses a
      left join statistics_ai_snapshots s on s.analysis_id = a.id
      where a.status = 'completed'
      order by coalesce(s.created_at, a.completed_at, a.created_at) desc
      limit 1
    `,
  )

  const row = result.rows[0]
  if (!row) return null
  const snapshotPayload = row.snapshotId
    ? {
      dataQuality: row.dataQuality,
      modelsUsed: row.responsePayload?.modelsUsed,
      processing: row.responsePayload?.processing,
      loadForecast: row.loadForecast,
      repairs: row.repairs,
      risks: row.risks,
      schemaVersion: 'ai-statistics-analysis.v1',
      status: row.responsePayload?.status ?? 'ok',
      summary: row.summary,
      telemetry: row.telemetry,
      warnings: row.warnings,
    }
    : row.responsePayload
  const {
    dataQuality: _dataQuality,
    loadForecast: _loadForecast,
    repairs: _repairs,
    risks: _risks,
    snapshotId: _snapshotId,
    summary: _summary,
    telemetry: _telemetry,
    warnings: _warnings,
    ...analysisRecord
  } = row

  const currentInput = await getAnalysisInput(row.periodEnd)

  return {
    ...analysisRecord,
    responsePayload: snapshotPayload ? normalizeAnalysis(snapshotPayload, currentInput) : null,
  }
}

export async function hasCompletedAnalysisForDate(reportDate?: string) {
  const result = await db.query<{ exists: boolean }>(
    `
      select exists (
        select 1
        from statistics_ai_analyses
        where period_end = coalesce($1::date, (select max(report_date) from daily_reports where completion_status = 'ready'))
          and status in ('running', 'completed')
      )
    `,
    [reportDate],
  )

  return Boolean(result.rows[0]?.exists)
}
