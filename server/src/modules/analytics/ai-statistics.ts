import { config } from '../../config.js'
import { db } from '../../db.js'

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
  forecast: number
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

type OpenRouterAttempt = {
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
          failureProbability: normalizeText(risk.failureProbability, `${Math.min(35, 8 + index * 4)}%`, 20),
          id: normalizeText(risk.id, `ai-risk-equipment-${index}`, 120),
          level: normalizeRiskLevel(risk.level),
          location: normalizeTractionSubstation(risk.location) || normalizeText(risk.location, 'Локация не определена', 220),
          name: normalizeText(risk.name, `Оборудование ${index + 1}`, 220),
          plannedRepair: normalizeText(risk.plannedRepair, 'По рекомендации ИИ', 220),
          riskIndex: typeof risk.riskIndex === 'number' ? risk.riskIndex : Number(risk.riskIndex ?? 50),
          type: normalizeText(risk.type, 'Оборудование', 120),
        }
      }

      const text = normalizeText(item, `Оборудование ${index + 1}`, 220)
      const match = /^(.+?)\s*\((.+?)\)$/.exec(text)
      const location = normalizeTractionSubstation(match?.[2] ?? text) || 'Локация не определена'

      return {
        factors: metricTexts.slice(index, index + 2).length ? metricTexts.slice(index, index + 2) : ['Фактор определен ИИ-анализом'],
        failureProbability: `${Math.min(35, 8 + index * 4)}%`,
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
          effect: 'Снижение риска после выполнения работ',
          equipment: normalizeText(repair.equipment, `Оборудование ${index + 1}`, 160),
          id: `ai-repair-recommendation-${index}`,
          priority: normalizePriority(repair.priority),
          reason: normalizeText(repair.reason, 'Рекомендация ИИ-анализа', 500),
          time: normalizeText(repair.time, 'Время не определено', 80),
        }
      })
      : recommendations.map((item, index) => ({
        date: 'По плану',
        effect: 'Снижение операционного риска',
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
  const rawPeriodSeries = forecast.periodSeries && typeof forecast.periodSeries === 'object'
    ? forecast.periodSeries as Record<string, unknown>
    : {}
  const periodSeries = {
    hour: normalizeForecastSeries(rawPeriodSeries.hour, baseline.periodSeries.hour),
    day: normalizeForecastSeries(rawPeriodSeries.day ?? forecast.series, baseline.periodSeries.day),
    week: normalizeForecastSeries(rawPeriodSeries.week, baseline.periodSeries.week),
    month: normalizeForecastSeries(rawPeriodSeries.month, baseline.periodSeries.month),
  }
  const rawSubstations = normalizeArray(forecast.substations)
    .map((item) => item && typeof item === 'object' ? item as Record<string, unknown> : null)
    .filter(Boolean)
  const substations = baseline.substations.map((station) => {
    const candidate = rawSubstations.find((item) => normalizeText(item?.name, '', 80) === station.name)
    if (!candidate) return station

    const candidateHour = Number(candidate.forecastHour)
    const candidateDay = Number(candidate.forecastDay)
    const baselineHour = Number(station.forecastHour)
    const baselineDay = Number(station.forecastDay)
    const risk = normalizeText(candidate.risk, station.risk, 30)

    return {
      ...station,
      factors: normalizeArray(candidate.factors).map((factor) => normalizeText(factor, '', 120)).filter(Boolean).slice(0, 4).length
        ? normalizeArray(candidate.factors).map((factor) => normalizeText(factor, '', 120)).filter(Boolean).slice(0, 4)
        : station.factors,
      forecastDay: String(Number.isFinite(candidateDay) && candidateDay >= baselineDay * 0.5 && candidateDay <= baselineDay * 1.5 ? roundLoad(candidateDay) : baselineDay),
      forecastHour: String(Number.isFinite(candidateHour) && candidateHour >= baselineHour * 0.5 && candidateHour <= baselineHour * 1.5 ? roundLoad(candidateHour) : baselineHour),
      risk: ['Низкий', 'Средний', 'Высокий', 'Критический'].includes(risk) ? risk : station.risk,
    }
  })

  return {
    ...forecast,
    insight: forecast.insight && typeof forecast.insight === 'object'
      ? forecast.insight
      : {
        description: [
          normalizeText(forecast.overloadRisk, '', 220),
          normalizeText(forecast.peakCurrentForecast, '', 220),
          normalizeText(forecast.temperatureForecast, '', 220),
        ].filter(Boolean).join('. ') || 'ИИ-анализ сформировал прогноз по последним отчетам.',
        title: `Прогноз нагрузки: ${normalizeText(forecast.trend, 'trend', 80)}`,
      },
    periodSeries,
    series: periodSeries.day,
    source: rawSubstations.length || normalizeArray(forecast.series).length || Object.keys(rawPeriodSeries).length
      ? 'ai-with-server-baseline'
      : 'server-baseline',
    substations,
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
  const criticalWarnings = warnings?.upsert?.filter((warning) => warning.severity === 'critical').length ?? 0
  const warningWarnings = warnings?.upsert?.filter((warning) => warning.severity === 'warning').length ?? 0
  const riskIndex = Math.min(100, 45 + criticalWarnings * 18 + warningWarnings * 8)
  const overallRisk = criticalWarnings > 0 ? 'critical' : warningWarnings > 1 ? 'high' : normalizeRiskLevel(summary.overallRisk)

  return {
    activeFeeders,
    currentLoadMw: baseline.currentLoadMw,
    currentTemperatureC,
    headline: normalizeText(summary.headline, risks.recommendations[0] ?? 'ИИ-анализ выявил отклонения и рекомендации', 220),
    loadTrendPercent: baseline.trendPercent,
    overallRisk,
    riskIndex: typeof summary.riskIndex === 'number' ? summary.riskIndex : riskIndex,
    totalFeeders,
  }
}

function normalizeAnalysis(raw: unknown, input: AnalysisInput): AnalysisResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('ИИ вернул пустой или некорректный JSON')
  }

  const analysis = raw as AnalysisResult
  const warnings = normalizeWarnings(analysis.warnings)
  const risks = normalizeRisks(analysis.risks)
  const riskEquipment = risks.equipment as Array<Record<string, unknown>>
  const levelCounts = {
    critical: riskEquipment.filter((item) => item.level === 'critical').length,
    high: riskEquipment.filter((item) => item.level === 'high').length,
    low: riskEquipment.filter((item) => item.level === 'low').length,
    medium: riskEquipment.filter((item) => item.level === 'medium').length,
  }
  if (!risks.distribution.length) {
    risks.distribution = [
      { color: '#ef4444', label: 'Критический', value: levelCounts.critical },
      { color: '#f97316', label: 'Высокий', value: levelCounts.high },
      { color: '#eab308', label: 'Средний', value: levelCounts.medium },
      { color: '#22c55e', label: 'Низкий', value: levelCounts.low },
    ].filter((item) => item.value > 0)
  }
  if (!risks.factors.length) {
    const factorGroups = [
      { label: 'Температура', pattern: /темп/i },
      { label: 'Перегрузка', pattern: /перегруз|нагруз/i },
      { label: 'Ток', pattern: /ток|\bа\b/i },
      { label: 'Мощность', pattern: /мощн|\bмвт\b/i },
      { label: 'Износ', pattern: /износ|возраст|изоляц/i },
    ]
    risks.factors = factorGroups.map((group) => {
      const matched = riskEquipment.filter((item) => normalizeArray(item.factors).some((factor) => group.pattern.test(normalizeText(factor, '', 200))))
      const value = matched.length
        ? Math.round(matched.reduce((total, item) => total + Number(item.riskIndex ?? 0), 0) / matched.length)
        : 0
      return { label: group.label, value }
    }).filter((item) => item.value > 0)

    if (!risks.factors.length) {
      const latestRows = input.reports[0]?.rows ?? []
      const maxTemperature = max(latestRows.map((row) => row.temperature)) ?? 0
      const maxCurrent = max(latestRows.map((row) => row.current)) ?? 0
      const averageVoltage = average(latestRows.map((row) => row.voltage)) ?? 220
      const unavailableShare = latestRows.length
        ? latestRows.filter((row) => /offline|disabled|fault|alarm/i.test(row.deviceStatus)).length / latestRows.length
        : 0
      risks.factors = [
        { label: 'Температура', value: Math.round(clamp((maxTemperature / 80) * 100, 0, 100)) },
        { label: 'Ток', value: Math.round(clamp((maxCurrent / 300) * 100, 0, 100)) },
        { label: 'Напряжение', value: Math.round(clamp((Math.abs(averageVoltage - 220) / 22) * 100, 0, 100)) },
        { label: 'Недоступность', value: Math.round(clamp(unavailableShare * 100, 0, 100)) },
      ]
    }
  }
  risks.metrics = risks.metrics.map((metric) => {
    if (metric.id === 'critical-equipment') {
      return { ...metric, hint: 'По списку оборудования ИИ', value: String(levelCounts.critical) }
    }
    return metric
  })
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
    dataQuality: Array.isArray(analysis.dataQuality) ? analysis.dataQuality : [],
    loadForecast: normalizeLoadForecast(analysis.loadForecast, input),
    repairs: normalizeRepairs(analysis.repairs),
    risks,
    schemaVersion: normalizeText(analysis.schemaVersion, 'ai-statistics-analysis.v1', 80),
    status: normalizeText(analysis.status, 'ok', 40),
    summary,
    telemetry: analysis.telemetry && typeof analysis.telemetry === 'object' ? analysis.telemetry : {},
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
    throw new Error('OpenRouter вернул обрыв JSON без закрывающей скобки')
  }

  if (/^(the user wants|we need|i need|first,? let|let'?s|нам нужно|пользователь хочет)/i.test(trimmed)) {
    throw new Error('OpenRouter вернул reasoning-only ответ вместо JSON')
  }

  throw new Error('OpenRouter не вернул JSON')
}

function compactBaselineForAi(input: AnalysisInput, tiny = false) {
  const baseline = buildBaselineLoadForecast(input)
  const daySeries = baseline.periodSeries.day
  const hourSeries = baseline.periodSeries.hour

  return {
    currentLoadMw: baseline.currentLoadMw,
    periodSeriesShape: {
      day: daySeries.map((point) => ({ actual: point.actual, time: point.time })),
      hour: tiny ? hourSeries.slice(0, 4).map((point) => ({ actual: point.actual, time: point.time })) : hourSeries.map((point) => ({ actual: point.actual, time: point.time })),
    },
    substations: baseline.substations,
    trendPercent: baseline.trendPercent,
  }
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
  const now = new Date(input.generatedAt)
  const safeCurrentLoad = latestLoad > 0 ? latestLoad : 0
  const trendMultiplier = 1 + trendPercent / 100

  const makeFutureSeries = (offsets: number[], unitMinutes: number, factors: number[], withDate = false): ForecastPoint[] => (
    offsets.map((offset, index) => {
      const factor = factors[index] ?? 1
      return {
        actual: safeCurrentLoad,
        forecast: roundLoad(safeCurrentLoad * factor * (index === 0 ? 1 : trendMultiplier)),
        time: formatChartTime(addMinskMinutes(now, offset * unitMinutes), withDate),
      }
    })
  )

  const periodSeries: Record<ForecastPeriod, ForecastPoint[]> = {
    hour: makeFutureSeries([0, 10, 20, 30, 40, 50, 60], 1, [1, 1.006, 1.012, 1.018, 1.025, 1.032, 1.04]),
    day: makeFutureSeries([0, 3, 6, 9, 12, 15, 18, 21, 24], 60, [1, 0.94, 0.9, 0.98, 1.04, 1.08, 1.14, 1.08, 1.02]),
    week: makeFutureSeries([0, 1, 2, 3, 4, 5, 6, 7], 24 * 60, [1, 1.01, 1.025, 1.015, 1.04, 0.94, 0.9, 1.02], true),
    month: makeFutureSeries(
      Array.from({ length: 31 }, (_item, index) => index),
      24 * 60,
      Array.from({ length: 31 }, (_item, index) => [1, 1.01, 1.025, 1.015, 1.04, 0.94, 0.9][index % 7]),
      true,
    ),
  }

  const substationLoads = new Map<string, number>()
  for (const row of latestReport?.rows ?? []) {
    substationLoads.set(row.substationCode, roundLoad((substationLoads.get(row.substationCode) ?? 0) + (row.power ?? 0)))
  }

  const riskLabel = (forecast: number, current: number) => {
    const growth = current > 0 ? (forecast - current) / current : 0
    if (growth >= 0.2) return 'Критический'
    if (growth >= 0.1) return 'Высокий'
    if (growth >= 0.04) return 'Средний'
    return 'Низкий'
  }

  const substations = Array.from(substationLoads.entries()).map(([name, current], index) => {
    const forecastHour = roundLoad(current * (1.02 + index * 0.002) * trendMultiplier)
    const forecastDay = roundLoad(current * (1.08 + index * 0.004) * trendMultiplier)
    return {
      current,
      factors: [
        `Тренд отчётов ${trendPercent >= 0 ? '+' : ''}${trendPercent}%`,
        'Суточный профиль нагрузки',
      ],
      forecastDay: String(forecastDay),
      forecastHour: String(forecastHour),
      id: `forecast-${name.replace(/\s+/g, '-').toLowerCase()}`,
      name,
      risk: riskLabel(forecastDay, current),
    }
  })

  return {
    currentLoadMw: safeCurrentLoad,
    periodSeries,
    series: periodSeries.day,
    substations,
    trendPercent,
  }
}

function normalizeForecastSeries(value: unknown, baseline: ForecastPoint[]) {
  const provided = normalizeArray(value)
    .map((item) => item && typeof item === 'object' ? item as Record<string, unknown> : null)
    .filter(Boolean)

  if (provided.length < 4) return baseline

  return baseline.map((point, index) => {
    const candidate = provided[index]
    const forecast = typeof candidate?.forecast === 'number' ? candidate.forecast : Number(candidate?.forecast)
    const isPlausible = Number.isFinite(forecast)
      && forecast >= Math.max(0, point.forecast * 0.5)
      && forecast <= Math.max(1, point.forecast * 1.5)

    return {
      actual: point.actual,
      forecast: isPlausible ? roundLoad(forecast) : point.forecast,
      time: point.time,
    }
  })
}

function compactAnalysisInput(input: AnalysisInput, maxAnomalies = 20, tiny = false) {
  const sourceReports = tiny ? input.reports.slice(0, 10) : input.reports
  const reports = sourceReports.map((report) => {
    const rows = report.rows
    const anomalies = [...rows]
      .sort((left, right) => (
        Math.max(right.temperature ?? 0, (right.current ?? 0) / 10, (right.power ?? 0) * 20)
        - Math.max(left.temperature ?? 0, (left.current ?? 0) / 10, (left.power ?? 0) * 20)
      ))
      .slice(0, Math.max(3, Math.ceil(maxAnomalies / Math.max(1, input.reports.length))))
      .map((row) => ({
        current: row.current,
        deviceId: row.deviceId,
        equipment: row.deviceName,
        inventoryNumber: row.inventoryNumber,
        location: row.substationCode,
        power: row.power,
        temperature: row.temperature,
        voltage: row.voltage,
      }))

    return {
      completionStatus: report.completionStatus,
      metrics: {
        averageCurrent: average(rows.map((row) => row.current)),
        averagePower: average(rows.map((row) => row.power)),
        averageTemperature: average(rows.map((row) => row.temperature)),
        averageVoltage: average(rows.map((row) => row.voltage)),
        maxCurrent: max(rows.map((row) => row.current)),
        maxPower: max(rows.map((row) => row.power)),
        maxTemperature: max(rows.map((row) => row.temperature)),
        totalPower: sum(rows.map((row) => row.power)),
      },
      reportDate: report.reportDate,
      rowsCount: rows.length,
      topRows: anomalies,
    }
  })

  return {
    generatedAt: input.generatedAt,
    periodEnd: input.periodEnd,
    periodStart: input.periodStart,
    repairs: input.repairs.slice(0, tiny ? 8 : 20),
    reports,
    thresholds: tiny ? [] : input.thresholds,
    warnings: input.warnings.slice(0, tiny ? 12 : 30),
    requiredForecastBaseline: compactBaselineForAi(input, tiny),
  }
}

function getLocalAnalysisFallback(input: AnalysisInput, reason: string): AnalysisResult {
  const compactInput = compactAnalysisInput(input, 12)
  const latestReport = compactInput.reports[0]
  const latestRows = latestReport?.topRows ?? []
  const maxTemperatureRow = [...latestRows].sort((left, right) => (right.temperature ?? 0) - (left.temperature ?? 0))[0]
  const maxPowerRow = [...latestRows].sort((left, right) => (right.power ?? 0) - (left.power ?? 0))[0]
  const maxTemperature = latestReport?.metrics.maxTemperature ?? maxTemperatureRow?.temperature ?? 0
  const averagePower = latestReport?.metrics.averagePower ?? 0
  const riskIndex = Math.min(100, Math.round((maxTemperature ?? 0) * 0.7 + (averagePower ?? 0) * 8))
  const riskLevel = riskIndex >= 85 ? 'critical' : riskIndex >= 70 ? 'high' : riskIndex >= 45 ? 'medium' : 'low'
  const warningEquipment = maxTemperatureRow?.equipment ?? maxPowerRow?.equipment ?? 'Оборудование не определено'
  const warningLocation = maxTemperatureRow?.location ?? maxPowerRow?.location ?? 'Локация не определена'

  return {
    dataQuality: [
      {
        level: 'warning',
        message: `OpenRouter не вернул пригодный ответ, применен локальный fallback-анализ. Причина: ${reason}`,
      },
    ],
    loadForecast: {
      insight: {
        description: 'Прогноз рассчитан по агрегированным ежедневным отчетам и текущим максимальным отклонениям.',
        title: 'Fallback-анализ: требуется повторить ИИ-анализ позже',
      },
      substations: latestRows.slice(0, 5).map((row, index) => ({
        factors: [
          row.temperature != null ? `Температура ${row.temperature}°C` : 'Температура не указана',
          row.power != null ? `Мощность ${row.power} МВт` : 'Мощность не указана',
        ],
        forecastDay: row.power != null ? `${Number((row.power * 1.08).toFixed(2))}` : '0',
        forecastHour: row.power != null ? `${Number((row.power * 1.03).toFixed(2))}` : '0',
        current: row.power ?? 0,
        id: `fallback-substation-${index}`,
        name: row.location,
        risk: riskLevel === 'critical' ? 'Критический' : riskLevel === 'high' ? 'Высокий' : riskLevel === 'medium' ? 'Средний' : 'Низкий',
      })),
    },
    repairs: {
      proposedRepairs: [],
      recommendations: [
        {
          date: formatMinskDate().split('-').reverse().join('.'),
          effect: 'Ожидаемое снижение риска после проверки: 30-45%',
          equipment: warningEquipment,
          id: `fallback-repair-${input.periodEnd}`,
          priority: riskLevel === 'critical' ? 'Срочно' : riskLevel === 'high' ? 'Высокий' : 'Средний',
          reason: 'Проверка по максимальным отклонениям ежедневного отчета',
          time: '02:00-06:00',
        },
      ],
    },
    risks: {
      equipment: latestRows.slice(0, 5).map((row, index) => ({
        factors: [
          row.temperature != null ? `Температура ${row.temperature}°C` : 'Нет температуры',
          row.current != null ? `Ток ${row.current} А` : 'Нет тока',
          row.power != null ? `Мощность ${row.power} МВт` : 'Нет мощности',
        ],
        failureProbability: `${Math.min(35, Math.max(5, Math.round(riskIndex / 4)))}%`,
        id: row.deviceId ?? `fallback-risk-${index}`,
        level: riskLevel === 'critical' ? 'critical' : riskLevel === 'high' ? 'high' : riskLevel === 'medium' ? 'medium' : 'low',
        location: row.location,
        name: row.equipment,
        plannedRepair: 'По решению диспетчера',
        riskIndex,
        type: 'Оборудование',
      })),
      metrics: [
        { hint: `Индекс: ${riskIndex}/100`, id: 'overall-risk', tone: riskLevel === 'critical' || riskLevel === 'high' ? 'red' : 'orange', value: riskLevel === 'critical' ? 'Критический' : riskLevel === 'high' ? 'Высокий' : riskLevel === 'medium' ? 'Средний' : 'Низкий' },
        { hint: 'По fallback-расчету', id: 'critical-equipment', value: String(riskLevel === 'critical' ? 1 : 0) },
      ],
      recommendations: [
        `${warningEquipment} (${warningLocation}): проверить параметры с максимальным отклонением и повторить ИИ-анализ после стабилизации ответа OpenRouter.`,
      ],
    },
    schemaVersion: 'ai-statistics-analysis.v1',
    status: 'fallback',
    summary: {
      activeFeeders: 47,
      currentLoadMw: Math.round((averagePower ?? 0) * 100),
      headline: `Fallback-анализ: риск ${riskLevel}, OpenRouter не вернул ответ`,
      loadTrendPercent: 0,
      overallRisk: riskLevel,
      riskIndex,
      totalFeeders: 50,
    },
    warnings: {
      resolve: [],
      upsert: [
        {
          actions: ['Повторить ИИ-анализ', 'Проверить ежедневные отчеты', 'Проверить оборудование с максимальным отклонением'],
          active: true,
          description: `OpenRouter не вернул пригодный ответ. Система применила fallback-анализ по ежедневным отчетам. Причина: ${reason}`,
          equipment: warningEquipment,
          externalKey: `ai-fallback-${input.periodEnd}`,
          location: warningLocation,
          severity: riskLevel === 'critical' || riskLevel === 'high' ? 'warning' : 'info',
          time: formatMinskTime(),
          title: 'ИИ-анализ выполнен в fallback-режиме',
        },
      ],
    },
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
    where dr.report_date >= coalesce($1::date, current_date) - interval '29 days'
      and ($1::date is null or dr.report_date <= $1::date)
    order by dr.report_date desc, drr.substation_code, drr.inventory_number
  `, [referenceDateValue ?? null])

  const reportsByDate = new Map<string, { completionStatus: string; reportDate: string; rows: DailyReportRow[] }>()

  for (const row of reportsResult.rows) {
    const report = reportsByDate.get(row.reportDate) ?? {
      completionStatus: row.completionStatus,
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
    order by active desc, updated_at desc
    limit 50
  `)

  const repairsResult = await db.query(`
    select substation, equipment, repair_type as "repairType", planned_date::text as date, start_time::text as "startTime",
      end_time::text as "endTime", priority, reason, impact, status
    from repairs
    where planned_date >= current_date - interval '30 days'
    order by planned_date desc, start_time desc
    limit 50
  `)

  const reports = Array.from(reportsByDate.values())
  const periodEnd = reports[0]?.reportDate ?? formatMinskDate()
  const periodStart = reports.at(-1)?.reportDate ?? periodEnd

  return {
    generatedAt: referenceDateValue ? `${referenceDateValue}T20:00:00+03:00` : new Date().toISOString(),
    periodEnd,
    periodStart,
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

async function requestOpenRouterAttempt(input: AnalysisInput, attempt: OpenRouterAttempt) {
  const payload = attempt.compact ? compactAnalysisInput(input, attempt.tiny ? 8 : 20, attempt.tiny) : input

  const body: Record<string, unknown> = {
    include_reasoning: false,
    max_tokens: attempt.tiny ? 1400 : 3200,
    messages: [
      {
        content: [
          'Ты аналитический модуль ASCM Brest для электросетевой статистики.',
          'КРИТИЧНО: верни только валидный минифицированный JSON. Первый символ ответа обязан быть {, последний символ обязан быть }.',
          'Не пиши рассуждения, пояснения, Markdown, ```json, списки, комментарии или текст до/после JSON.',
          'Все имена свойств JSON обязаны быть в двойных кавычках. Все строки обязаны быть в двойных кавычках.',
          'Не используй одинарные кавычки, trailing comma, undefined, NaN, Infinity.',
          'Анализируй ежедневные отчеты, пороги, текущие предупреждения и ремонты.',
          'Домен системы: только тяговые подстанции ТП №1-ТП №8 и их устройства из daily report.',
          'Не используй НС, РЧВ, КНС, насосы, расход воды, давление на выходе, датчики давления или другие водоканальные объекты.',
          'Если видишь устаревшие предупреждения по НС/РЧВ/КНС/насосам, добавь их externalKey в warnings.resolve и не добавляй в warnings.upsert.',
          'Не выдумывай фактические измерения: используй только переданные значения.',
          'Фактические currentLoadMw, activeFeeders, totalFeeders, currentTemperatureC бери из последнего отчёта; не подменяй их прогнозом.',
          'Для warnings.upsert указывай externalKey, severity critical|warning|info, title, time, description, equipment, location, actions, active.',
          'Для repairs.proposedRepairs используй substation, equipment, repairType, date DD.MM.YYYY, time HH:mm-HH:mm, priority Критический|Высокий|Средний|Низкий, reason, impact, status planned.',
          'Верни loadForecast.periodSeries.day. Если хватает места, добавь hour. week/month можно не возвращать: система достроит baseline.',
          'Для каждой точки: {time,actual,forecast}; actual копируй из requiredForecastBaseline.periodSeriesShape, forecast рассчитай по тренду отчётов и факторам риска.',
          'Не меняй число точек и time из requiredForecastBaseline.periodSeriesShape для возвращаемых периодов. Все actual/forecast — number или null, никогда не строка.',
          'Для loadForecast.substations верни все ТП из baseline: id,name,current,forecastHour,forecastDay,risk Низкий|Средний|Высокий|Критический,factors.',
          'Для loadForecast.insight верни title и description с пиком, изменением в % и ключевыми факторами.',
          'Схема: schemaVersion,status,summary{headline,overallRisk,riskIndex},warnings{upsert,resolve},risks{equipment,recommendations},repairs{recommendations,proposedRepairs},loadForecast{periodSeries,substations,insight},dataQuality.',
          'Если данных мало, верни JSON с пустыми массивами и кратким summary.',
        ].join('\n'),
        role: 'system',
      },
      {
        content: JSON.stringify(payload),
        role: 'user',
      },
    ],
    model: attempt.model,
    reasoning: {
      enabled: true,
      effort: 'minimal',
      exclude: true,
    },
    reasoning_effort: 'minimal',
    stream: false,
    temperature: 0.1,
  }

  if (attempt.tiny) {
    body.temperature = 0
  }

  if (attempt.responseFormat) {
    body.response_format = { type: 'json_object' }
  }

  const response = await fetch(`${config.openRouterBaseUrl}/chat/completions`, {
    body: JSON.stringify(body),
    headers: {
      Authorization: `Bearer ${config.openRouterApiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': config.openRouterSiteUrl,
      'X-Title': config.openRouterAppName,
    },
    method: 'POST',
    signal: AbortSignal.timeout(config.openRouterTimeoutMs),
  })

  const data = (await response.json().catch(() => null)) as {
    choices?: Array<{
      finish_reason?: string
      message?: {
        content?: unknown
        refusal?: string
      }
    }>
    error?: { message?: string }
  } | null

  if (!response.ok) {
    throw new Error(data?.error?.message ?? `OpenRouter вернул HTTP ${response.status}`)
  }

  const choice = data?.choices?.[0]
  const content = getMessageContent(choice?.message?.content).trim()
  if (!content) {
    const finishReason = choice?.finish_reason ? ` finish_reason=${choice.finish_reason}.` : ''
    const refusal = choice?.message?.refusal ? ` refusal=${choice.message.refusal}` : ''
    throw new Error(`OpenRouter вернул пустой ответ.${finishReason}${refusal}`)
  }

  try {
    const analysis = normalizeAnalysis(extractJson(content), input)
    analysis.dataQuality = [
      ...(analysis.dataQuality ?? []),
      {
        level: 'info',
        message: `OpenRouter model: ${attempt.model}; attempt: ${attempt.name}`,
      },
    ]
    return analysis
  } catch (error) {
    const snippet = content.slice(0, 600).replace(/\s+/g, ' ').trim()
    const message = error instanceof Error ? error.message : 'Некорректный JSON'
    throw new Error(`${message}. Фрагмент ответа OpenRouter: ${snippet}`)
  }
}

async function requestOpenRouterAnalysis(input: AnalysisInput) {
  if (!config.openRouterApiKey) {
    throw new Error('OPENROUTER_API_KEY не задан в env сервера')
  }

  const models = Array.from(new Set([config.openRouterModel, ...config.openRouterFallbackModels]))
  const attempts: OpenRouterAttempt[] = models.flatMap((model) => [
    { compact: true, model, name: `${model}:compact-json-mode`, responseFormat: true },
    { compact: true, model, name: `${model}:compact-plain`, responseFormat: false },
    { compact: true, model, name: `${model}:tiny`, responseFormat: true, tiny: true },
  ])
  const errors: string[] = []

  for (const attempt of attempts) {
    try {
      return await requestOpenRouterAttempt(input, attempt)
    } catch (error) {
      errors.push(`${attempt.name}: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`)
    }
  }

  return normalizeAnalysis(getLocalAnalysisFallback(input, errors.join(' | ')), input)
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

  const analysisRow = await db.query<{ id: string }>(
    `
      insert into statistics_ai_analyses (period_start, period_end, status, model, trigger_type, request_payload, created_by)
      values ($1::date, $2::date, 'running', $3, $4, $5::jsonb, $6::uuid)
      returning id
    `,
    [input.periodStart, input.periodEnd, config.openRouterModel, triggerType, JSON.stringify(input), userId],
  )
  const analysisId = analysisRow.rows[0].id

  try {
    const analysis = await requestOpenRouterAnalysis(input)
    await applyAnalysis(analysis)
    await saveStatisticsAiSnapshot(analysisId, input, analysis)

    const result = await db.query(
      `
        update statistics_ai_analyses
        set status = 'completed',
            response_payload = $2::jsonb,
            completed_at = now()
        where id = $1
        returning id, period_start::text as "periodStart", period_end::text as "periodEnd", status, model, trigger_type as "triggerType",
          response_payload as "responsePayload", error_message as "errorMessage", created_at as "createdAt", completed_at as "completedAt"
      `,
      [analysisId, JSON.stringify(analysis)],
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
      loadForecast: row.loadForecast,
      repairs: row.repairs,
      risks: row.risks,
      schemaVersion: 'ai-statistics-analysis.v1',
      status: 'ok',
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
