import type { ReportDevice } from './equipment-analysis.js'

type Report = { reportDate: string; source?: string; completionStatus: string; rows: ReportDevice[] }
const numeric = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const round = (value: number) => Number(value.toFixed(5))
const day = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86400000

function summarizeValues(values: Array<{ date: string; value: unknown }>, compact: boolean) {
  const known = values.filter(item => item.value != null)
  const numbers = known.filter((item): item is { date: string; value: number } => numeric(item.value))
  if (!numbers.length) return { observations: known.length, missing: values.length - known.length,
    changes: known.filter((item, index) => index === 0 || item.value !== known[index - 1].value) }
  const otherValues = known.filter(item => !numeric(item.value))
  const mixedValues = otherValues.length ? otherValues : undefined
  const first = numbers[0], last = numbers.at(-1)!
  const min = numbers.reduce((a, b) => a.value <= b.value ? a : b)
  const max = numbers.reduce((a, b) => a.value >= b.value ? a : b)
  const meanX = numbers.reduce((sum, item) => sum + day(item.date), 0) / numbers.length
  const mean = numbers.reduce((sum, item) => sum + item.value, 0) / numbers.length
  const denominator = numbers.reduce((sum, item) => sum + (day(item.date) - meanX) ** 2, 0)
  const slope = denominator && numbers.length >= 3
    ? numbers.reduce((sum, item) => sum + (day(item.date) - meanX) * (item.value - mean), 0) / denominator : null
  if (min.value === max.value) return { observations: numbers.length, missing: values.length - known.length, otherValues: mixedValues, constant: min.value }
  return { observations: numbers.length, missing: values.length - known.length, otherValues: mixedValues, min: compact ? min.value : min, max: compact ? max.value : max,
    average: round(mean), delta: round(last.value - first.value), trendPerDay: slope == null ? null : round(slope) }
}

export function summarizeReportHistory(reports: Report[], periodEnd: string, compact = false) {
  const ordered = [...reports].sort((a, b) => a.reportDate.localeCompare(b.reportDate))
  const devices = reports[0]?.rows ?? []
  return { periodStart: ordered[0]?.reportDate ?? periodEnd, periodEnd, reportCount: reports.length,
    missingReportDays: ordered.length ? Math.max(0, day(periodEnd) - day(ordered[0].reportDate) + 1 - ordered.length) : 0,
    sources: Array.from(new Set(ordered.map(report => report.source ?? 'unknown'))),
    devices: devices.map(device => {
      const rows = ordered.map(report => ({ date: report.reportDate, row: report.rows.find(row => row.inventoryNumber === device.inventoryNumber) }))
      const keys = new Set(rows.flatMap(({ row }) => Object.keys(row?.metrics ?? {})))
      const fields = ['current', 'voltage', 'temperature', 'power'] as const
      return { inventoryNumber: device.inventoryNumber, missingDeviceReports: rows.filter(item => !item.row).length,
        statusChanges: compact ? undefined : rows.filter((item, index) => item.row && item.row.deviceStatus !== rows[index - 1]?.row?.deviceStatus)
          .map(item => ({ date: item.date, status: item.row!.deviceStatus })),
        metrics: Object.fromEntries([
          ...fields.map(key => [key, summarizeValues(rows.map(({ date, row }) => ({ date, value: row?.[key] })), compact)]),
          ...Array.from(keys).filter(key => {
            const field = ({ 'device-current': 'current', 'device-voltage': 'voltage', 'device-temperature': 'temperature', 'device-power': 'power' } as const)[key as 'device-current']
            return !field || rows.some(({ row }) => row?.metrics[key] != null && row.metrics[key] !== row[field])
          })
            .map(key => [key, summarizeValues(rows.map(({ date, row }) => ({ date, value: row?.metrics[key] })), compact) ]),
        ]),
      }
    }),
  }
}

export function detailedRecentReports<T extends Report>(reports: T[], periodEnd: string): T[] {
  return reports.filter(report => day(report.reportDate) >= day(periodEnd) - 2 && day(report.reportDate) <= day(periodEnd))
}

export function reportThresholdFindings(reports: Report[], thresholds: Array<{ id?: string; payload?: unknown }>) {
  const section = thresholds.find(section => section.id === 'statistics_device_metric_thresholds')
  const cards = (section?.payload as { cards?: Array<{ id: string; parameterCode?: string; title?: string; unit?: string; criticalDirection?: string; values?: Record<string, unknown> }> } | undefined)?.cards ?? []
  const fields: Record<string, 'current' | 'voltage' | 'temperature' | 'power'> = { 'device-current': 'current', 'device-voltage': 'voltage', 'device-temperature': 'temperature', 'device-power': 'power' }
  const bound = (value: unknown) => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
  return (reports[0]?.rows ?? []).map(device => ({ inventoryNumber: device.inventoryNumber, checkedMetrics: cards.map(card => card.parameterCode || card.id), findings: cards.map(card => {
    const key = card.parameterCode || card.id
    const limits = { min: bound(card.values?.min), max: bound(card.values?.max), critical: bound(card.values?.critical) }
    const observations = reports.map(report => {
      const row = report.rows.find(row => row.inventoryNumber === device.inventoryNumber)
      const value = row && (fields[key] ? row[fields[key]] : row.metrics[key])
      if (!numeric(value)) return null
      const violations = [limits.min != null && value < limits.min ? 'below-min' : '', limits.max != null && value > limits.max ? 'above-max' : '',
        limits.critical != null && (card.criticalDirection === 'below' ? value <= limits.critical : value >= limits.critical) ? 'critical' : ''].filter(Boolean)
      return { date: report.reportDate, value, violations }
    }).filter(item => item != null)
    return { metric: key, latest: observations.find(item => item.date === reports[0]?.reportDate) ?? null,
      daysOutsideRange: observations.filter(item => item.violations.length).length, criticalDays: observations.filter(item => item.violations.includes('critical')).length }
  }).filter(item => item.daysOutsideRange > 0 || !item.latest) }))
}
