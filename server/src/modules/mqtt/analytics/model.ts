import type { MetricLimits } from '../limits.js'

export type SamplePoint = { time: string; value: number; min: number; max: number; count: number; last?: number; reset?: boolean }
export type ForecastPoint = { time: string; value: number; lower: number; upper: number }
export type MetricAnalysis = ReturnType<typeof analyseMetric>
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length ? (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2 : null
}

export function analyseMetric(input: {
  topic: string; key: string; label: string; unit: string; points: SamplePoint[]; limits: MetricLimits;
  now: string; forecastMinutes: number; cadenceSeconds?: number | null; discrete?: boolean
}) {
  const points = input.points.filter(p => Number.isFinite(p.value) && Number.isFinite(Date.parse(p.time)))
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
  const last = points.at(-1)
  const lastValue = last ? last.last ?? last.value : null
  const gaps = points.slice(1).map((p, i) => (Date.parse(p.time) - Date.parse(points[i].time)) / 1000).filter(g => g > 0)
  const cadence = input.cadenceSeconds ?? median(gaps)
  const gapTolerance = Math.max(cadence ?? 0, median(gaps) ?? 0) * 3
  const ageSeconds = last ? Math.max(0, (Date.parse(input.now) - Date.parse(last.time)) / 1000) : null
  const stale = ageSeconds !== null && cadence !== null ? ageSeconds > Math.max(cadence * 3, 300) : null
  const warnings: Array<{ severity: 'critical' | 'warning' | 'info'; code: string; message: string }> = []
  if (!last) warnings.push({ severity: 'info', code: 'no-data', message: 'За выбранный период нет обычных числовых публикаций.' })
  if (last && cadence === null) warnings.push({ severity: 'info', code: 'cadence-unknown', message: 'Периодичность не определена: недостаточно обычных публикаций для оценки свежести.' })
  if (stale) warnings.push({ severity: 'warning', code: 'stale', message: 'Поступление показаний задерживается относительно наблюдаемой периодичности.' })
  const critical = last && input.limits.critical !== null && (input.limits.criticalDirection === 'below'
    ? lastValue! <= input.limits.critical : lastValue! >= input.limits.critical)
  if (critical) warnings.push({ severity: stale ? 'warning' : 'critical', code: 'threshold', message: `Последнее полученное значение ${lastValue} ${input.unit}: достигнут критический порог ${input.limits.criticalDirection === 'below' ? '≤' : '≥'} ${input.limits.critical}.${stale ? ' Данные устарели.' : ''}` })
  // Не обучаем тренд через длительные разрывы и сбросы накопительных счётчиков.
  let segment = points.slice(-36)
  const cumulative = ['water', 'power_consumption', 'pulse_conv'].includes(input.key)
  let reset = cumulative && !!segment[0]?.reset
  let gapsCount = 0
  for (let i = 1; i < points.length; i++) {
    if (gapTolerance && Date.parse(points[i].time) - Date.parse(points[i - 1].time) > gapTolerance * 1000) gapsCount++
  }
  for (let i = segment.length - 1; i > 0; i--) {
    if ((gapTolerance && Date.parse(segment[i].time) - Date.parse(segment[i - 1].time) > gapTolerance * 1000)
      || (cumulative && (segment[i].reset || (segment[i].last ?? segment[i].value) < (segment[i - 1].last ?? segment[i - 1].value)))) {
      reset = cumulative && (!!segment[i].reset || (segment[i].last ?? segment[i].value) < (segment[i - 1].last ?? segment[i - 1].value))
      segment = segment.slice(i); break
    }
  }
  if (cumulative) segment = segment.map(p => p.reset ? { ...p, value: p.last ?? p.value } : p)
  if (gapsCount) warnings.push({ severity: 'warning', code: 'gaps', message: `В истории обнаружены длительные разрывы: ${gapsCount}. Прогноз использует последний непрерывный участок.` })
  if (reset) warnings.push({ severity: 'warning', code: 'counter-reset', message: 'Обнаружено снижение накопительного счётчика. Возможен сброс или смена источника; отрицательный расход не рассчитывается.' })
  const forecast: { points: ForecastPoint[]; reason: string | null; slopePerHour: number | null; horizonMinutes: number; residualStd: number | null; thresholdCrossingAt: string | null } = {
    points: [], reason: null, slopePerHour: null, horizonMinutes: 0, residualStd: null, thresholdCrossingAt: null,
  }
  const span = segment.length > 1 ? (Date.parse(segment.at(-1)!.time) - Date.parse(segment[0].time)) / 1000 : 0
  if (input.discrete) forecast.reason = 'Состояния оборудования не экстраполируются как непрерывные измерения.'
  else if (stale) forecast.reason = 'Нет достаточно свежих обычных публикаций для прогноза.'
  else if (segment.length < 6 || !cadence || span < cadence * 3) forecast.reason = 'Недостаточно последовательных точек: нужны минимум 6 точек и несколько интервалов наблюдения.'
  else {
    const start = Date.parse(segment[0].time)
    const xs = segment.map(p => (Date.parse(p.time) - start) / 3600000)
    const meanX = xs.reduce((a, b) => a + b, 0) / xs.length
    const meanY = segment.reduce((a, p) => a + p.value, 0) / segment.length
    const xx = xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0)
    let slope = xs.reduce((sum, x, i) => sum + (x - meanX) * (segment[i].value - meanY), 0) / xx
    if (cumulative) slope = Math.max(0, slope)
    const intercept = meanY - slope * meanX
    const residualStd = Math.sqrt(segment.reduce((sum, p, i) => sum + (p.value - (intercept + slope * xs[i])) ** 2, 0) / Math.max(1, segment.length - 2))
    const horizon = Math.min(input.forecastMinutes * 60, span / 2, 3600)
    const steps = Math.max(1, Math.min(12, Math.ceil(horizon / cadence)))
    forecast.slopePerHour = slope; forecast.residualStd = residualStd; forecast.horizonMinutes = horizon / 60
    for (let step = 1; step <= steps; step++) {
      const elapsed = horizon * step / steps
      const totalElapsed = elapsed + (ageSeconds ?? 0)
      const x = xs.at(-1)! + totalElapsed / 3600
      // Приращение от последнего факта; накопленный счётчик не прыгает в прошлое.
      const value = lastValue! + slope * totalElapsed / 3600
      const spread = 2 * residualStd * Math.sqrt(1 + 1 / segment.length + (x - meanX) ** 2 / xx)
      forecast.points.push({ time: new Date(Date.parse(input.now) + elapsed * 1000).toISOString(), value,
        lower: cumulative ? Math.max(lastValue!, value - spread) : value - spread, upper: value + spread })
    }
    if (!critical && input.limits.critical !== null) {
      const crossing = forecast.points.find(p => input.limits.criticalDirection === 'below' ? p.value <= input.limits.critical! : p.value >= input.limits.critical!)
      if (crossing) {
        forecast.thresholdCrossingAt = crossing.time
        warnings.push({ severity: 'warning', code: 'forecast-threshold', message: 'Линейный прогноз достигает настроенного критического порога. Это оценка, а не подтверждённая авария.' })
      }
    }
  }
  const count = points.reduce((sum, p) => sum + p.count, 0)
  const ratePerHour = cumulative && !input.discrete && segment.length >= 2 && span > 0
    ? ((segment.at(-1)!.last ?? segment.at(-1)!.value) - (segment[0].last ?? segment[0].value)) / (span / 3600) : null
  return { topic: input.topic, key: input.key, label: input.label, unit: input.unit, limits: input.limits,
    points, sampleCount: count, lastValue, lastAt: last?.time ?? null,
    min: points.length ? Math.min(...points.map(p => p.min)) : null,
    max: points.length ? Math.max(...points.map(p => p.max)) : null,
    average: count ? points.reduce((sum, p) => sum + p.value * p.count, 0) / count : null,
    cadenceSeconds: cadence, ageSeconds, stale, discrete: !!input.discrete, cumulative, ratePerHour,
    forecast, warnings }
}
