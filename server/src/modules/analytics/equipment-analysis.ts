// Report values remain authoritative. AI assessments are joined by inventory number.
export type ReportDevice = {
  inventoryNumber: string; deviceName: string; deviceType: string; deviceStatus: string
  substationCode: string; current: number | null; voltage: number | null
  temperature: number | null; power: number | null
  metrics: Record<string, number | string | boolean | null>
}
export type DeviceAssessment = {
  inventoryNumber: string; assessment: string; recommendations: string[]
  forecast: { powerDay: number | null; temperatureDay: number | null; explanation: string; source?: string }
  level: 'low' | 'medium' | 'high' | 'critical'; riskIndex: number | null
  factors: string[]; source: 'ai' | 'unavailable'
}
const text = (value: unknown, length = 400) => typeof value === 'string' ? value.trim().slice(0, length) : ''
const strings = (value: unknown) => Array.isArray(value) ? value.map(item => text(item)).filter(Boolean).slice(0, 6) : []
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null

export function normalizeDeviceAssessments(value: unknown, devices: ReportDevice[]): DeviceAssessment[] {
  const items = Array.isArray(value) ? value.filter(item => item && typeof item === 'object') as Record<string, unknown>[] : []
  return devices.map(device => {
    const item = items.find(item => item.inventoryNumber === device.inventoryNumber)
    const forecast = item?.forecast && typeof item.forecast === 'object' ? item.forecast as Record<string, unknown> : {}
    let level = ['low', 'medium', 'high', 'critical'].includes(String(item?.level)) ? item!.level as DeviceAssessment['level'] : 'low'
    let riskIndex = number(item?.riskIndex)
    if (riskIndex != null) {
      const indexedLevel = riskIndex >= 80 ? 'critical' : riskIndex >= 60 ? 'high' : riskIndex >= 30 ? 'medium' : 'low'
      const levels = ['low', 'medium', 'high', 'critical']
      if (levels.indexOf(indexedLevel) > levels.indexOf(level)) level = indexedLevel
      riskIndex = Math.max({ low: 0, medium: 30, high: 60, critical: 80 }[level], riskIndex)
    }
    if (item && /alarm|fault/i.test(device.deviceStatus)) { level = 'critical'; riskIndex = Math.max(80, riskIndex ?? 0) }
    return {
      inventoryNumber: device.inventoryNumber,
      assessment: text(item?.assessment) || 'ИИ-оценка не получена',
      recommendations: strings(item?.recommendations),
      forecast: {
        powerDay: number(forecast.powerDay) != null && Number(forecast.powerDay) >= 0 ? number(forecast.powerDay) : null,
        temperatureDay: number(forecast.temperatureDay), explanation: text(forecast.explanation), source: text(forecast.source),
      },
      level, riskIndex: riskIndex == null ? null : Math.max(0, Math.min(100, riskIndex)),
      factors: strings(item?.factors), source: item && item.source !== 'unavailable' && text(item.assessment) ? 'ai' : 'unavailable',
    }
  })
}

export function buildReportTelemetry(reports: Array<{ reportDate: string; completionStatus: string; rows: ReportDevice[] }>, assessments: unknown) {
  const latest = reports[0]
  const deviceAnalyses = normalizeDeviceAssessments(assessments, latest?.rows ?? []).map(item => {
    const powerDay = item.forecast.powerDay ?? reportTrend(reports, item.inventoryNumber, 'power')
    const temperatureDay = item.forecast.temperatureDay ?? reportTrend(reports, item.inventoryNumber, 'temperature')
    const hasTrend = (item.forecast.powerDay == null && powerDay != null) || (item.forecast.temperatureDay == null && temperatureDay != null)
    return { ...item, forecast: { powerDay, temperatureDay,
      source: hasTrend || item.forecast.source === 'report-trend' ? 'report-trend' : item.forecast.powerDay != null || item.forecast.temperatureDay != null ? 'ai' : 'unavailable',
      explanation: hasTrend ? `Линейный тренд по ежедневным отчётам относительно ${latest?.reportDate}. ИИ не дала полный численный прогноз.` : item.forecast.explanation } }
  })
  return {
    reportDate: latest?.reportDate ?? null,
    completionStatus: latest?.completionStatus ?? null,
    devices: latest?.rows ?? [],
    deviceAnalyses,
    history: reports.map(report => ({ reportDate: report.reportDate, devices: report.rows.map(row => ({
      inventoryNumber: row.inventoryNumber, current: row.current, voltage: row.voltage,
      temperature: row.temperature, power: row.power, metrics: row.metrics,
    })) })),
  }
}

export function reportTrend(reports: Array<{ reportDate: string; rows: ReportDevice[] }>, inventoryNumber: string, key: 'power' | 'temperature', daysAhead = 1): number | null {
  const observations = reports.map(report => ({ day: Date.parse(report.reportDate) / 86400000, value: report.rows.find(row => row.inventoryNumber === inventoryNumber)?.[key] }))
    .filter((point): point is { day: number; value: number } => typeof point.value === 'number' && Number.isFinite(point.value) && Number.isFinite(point.day))
  if (new Set(observations.map(point => point.day)).size < 3) return null
  const lastDay = Math.max(...observations.map(point => point.day))
  const meanX = observations.reduce((total, point) => total + point.day - lastDay, 0) / observations.length
  const meanY = observations.reduce((total, point) => total + point.value, 0) / observations.length
  const denominator = observations.reduce((total, point) => total + (point.day - lastDay - meanX) ** 2, 0)
  if (!denominator) return null
  const slope = observations.reduce((total, point) => total + (point.day - lastDay - meanX) * (point.value - meanY), 0) / denominator
  const estimate = meanY + slope * (daysAhead - meanX)
  return Number((key === 'power' ? Math.max(0, estimate) : estimate).toFixed(2))
}
