import { useEffect, useState } from 'react'
import { apiFetch, connectRealtime } from '../../../../../shared/api/http'
import { telemetryMetrics, repairsMetrics, riskMetrics, type AiStatisticsAnalysis, type RepairTask, type TelemetryEquipmentCard, type TelemetryMetric, type RiskMetric } from './statistics-data'

export type ReportDevice = {
  inventoryNumber: string; deviceName: string; deviceType: string; deviceStatus: string; substationCode: string
  current: number | null; voltage: number | null; temperature: number | null; power: number | null
  metrics: Record<string, number | string | boolean | null>
}
export type DeviceAssessment = {
  inventoryNumber: string; assessment: string; level: 'low' | 'medium' | 'high' | 'critical'; riskIndex: number | null
  factors: string[]; recommendations: string[]; source: 'ai' | 'unavailable'
  forecast: { powerDay: number | null; temperatureDay: number | null; explanation: string; source?: string }
}
export type ReportIncident = {
  id: string; equipment: string; substation: string | null; title: string; date: string
  severity: string; status: string; demo: boolean
}
export type ReportTelemetry = {
  loadForecast?: AiStatisticsAnalysis['loadForecast']
  incidents?: ReportIncident[]
  demoHourly?: boolean
  reportDate: string | null; completionStatus: string | null; devices: ReportDevice[]; deviceAnalyses: DeviceAssessment[]
  history: Array<{ reportDate: string; devices: Array<Pick<ReportDevice, 'inventoryNumber' | 'current' | 'voltage' | 'temperature' | 'power' | 'metrics'>> }>
}
let pending: Promise<ReportTelemetry> | undefined
let expiresAt = 0
let invalidatedAt = 0
function loadReport() {
  if (!pending || Date.now() > expiresAt) {
    expiresAt = Date.now() + 10_000
    pending = apiFetch<ReportTelemetry>('/analytics/report-data').catch(error => { pending = undefined; throw error })
  }
  return pending
}
export function useReportTelemetry(analysis?: AiStatisticsAnalysis | null) {
  const [report, setReport] = useState<ReportTelemetry | undefined>()
  const [error, setError] = useState('')
  useEffect(() => {
    let mounted = true
    const refresh = () => { void loadReport().then(data => { if (mounted) { setReport(data); setError('') } }).catch(() => { if (mounted) setError('Не удалось загрузить отчётные данные') }) }
    refresh()
    const disconnect = connectRealtime(event => {
      if (event.type !== 'statistics-ai-analysis:changed' && event.type !== 'alarms:changed') return
      const now = Date.now()
      if (now - invalidatedAt > 100) {
        expiresAt = 0
        invalidatedAt = now
      }
      refresh()
    })
    return () => { mounted = false; disconnect() }
  }, [])
  const source = report ?? analysis?.telemetry
  const matches = source?.reportDate === analysis?.telemetry?.reportDate
  return { telemetry: source ? { ...source, deviceAnalyses: matches ? analysis?.telemetry?.deviceAnalyses ?? [] : [] } : undefined, error }
}
export function invalidateReportData() {
  expiresAt = 0
}

export function useLoadForecast(analysis?: AiStatisticsAnalysis | null) {
  const { telemetry } = useReportTelemetry(analysis)
  return {
    forecast: telemetry?.reportDate && telemetry.reportDate !== analysis?.telemetry?.reportDate
      ? telemetry.loadForecast : analysis?.loadForecast ?? telemetry?.loadForecast,
    demoHourly: telemetry?.demoHourly,
  }
}

export const displayNumber = (value: number | null | undefined, unit = '') => value == null || !Number.isFinite(value) ? 'Нет данных' : `${Number(value.toFixed(2))}${unit}`
export const isFeeder = (device: ReportDevice) => /^ЛВ\s*\d/i.test(device.deviceName)
export function getReportMetrics(telemetry?: ReportTelemetry): TelemetryMetric[] {
  const devices = telemetry?.devices ?? []
  const values = (key: 'current' | 'voltage' | 'temperature' | 'power') => devices.map(device => device[key]).filter((value): value is number => value != null)
  const avg = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
  const temps = values('temperature'); const powers = values('power')
  const metrics = [displayNumber(avg(values('current')), ' А'), displayNumber(avg(values('voltage')), ' В'), displayNumber(temps.length ? Math.max(...temps) : null, '°C'), displayNumber(powers.length ? powers.reduce((a, b) => a + b, 0) : null, ' МВт')]
  return telemetryMetrics.map((metric, index) => ({ ...metric, value: metrics[index], hint: telemetry?.reportDate ? `По отчёту ${telemetry.reportDate}` : 'Отчёт не загружен' }))
}
export function getEquipmentCards(telemetry?: ReportTelemetry): TelemetryEquipmentCard[] {
  return (telemetry?.devices ?? []).filter(device => !isFeeder(device)).map(device => ({
    id: device.inventoryNumber, name: `${device.deviceName} · ${device.substationCode}`,
    type: /трансформатор/i.test(device.deviceType) ? 'transformer' : /выпрямител/i.test(device.deviceType) ? 'rectifier' : 'other',
    status: /offline|disabled/i.test(device.deviceStatus) ? 'offline' : /alarm|fault|warning/i.test(device.deviceStatus) ? 'warning' : 'online',
    location: `${device.deviceStatus} · ${telemetry?.reportDate ?? ''}`, efficiency: '', lastUpdate: telemetry?.reportDate ?? '',
    assessment: telemetry?.deviceAnalyses.find(item => item.inventoryNumber === device.inventoryNumber),
    parameters: [
      { label: 'Мощность по отчёту', value: displayNumber(device.power, ' МВт') },
      { label: 'Ток по отчёту', value: displayNumber(device.current, ' А') },
      { label: 'Напряжение по отчёту', value: displayNumber(device.voltage, ' В') },
      { label: 'Температура по отчёту', value: displayNumber(device.temperature, '°C') },
      ...Object.entries(device.metrics).filter(([key]) => !['device-power', 'device-current', 'device-voltage', 'device-temperature'].includes(key)).map(([label, value]) => ({ label, value: value == null ? 'Нет данных' : String(value) })),
    ],
  }))
}
export function getPreparedRiskMetrics(analysis?: AiStatisticsAnalysis | null, incidents?: ReportIncident[]): RiskMetric[] {
  const byId = new Map(analysis?.risks?.metrics?.map(metric => [metric.id, metric]))
  return riskMetrics.map(metric => ({ ...metric, value: 'Нет данных', hint: 'Анализ не получен', ...(byId.get(metric.id) ?? {}), ...(metric.id === 'incidents-30' && incidents ? { value: String(incidents.length), hint: 'По журналу за 30 дней до даты отчёта' } : {}), icon: metric.icon }))
}
export function getRepairsMetrics(repairs?: RepairTask[]) {
  return repairsMetrics.map((metric, index) => ({ ...metric,
    value: repairs ? index === 0 ? String(repairs.filter(item => item.status === 'planned').length)
      : index === 1 ? String(repairs.filter(item => item.status === 'in-progress').length)
      : index === 2 ? String(repairs.filter(item => item.status === 'completed' && Date.parse(item.date.split('.').reverse().join('-')) >= Date.now() - 30 * 86400000).length) : 'Не рассчитано' : 'Нет данных',
    hint: index === 3 ? 'Нет подтверждённой оценки эффекта работ' : 'По журналу ремонтов',
  }))
}
