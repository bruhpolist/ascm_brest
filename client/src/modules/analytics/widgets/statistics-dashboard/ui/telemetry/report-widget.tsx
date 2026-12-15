import { getReportMetrics, useReportTelemetry } from '../../model/report-analytics'
import type { AiStatisticsAnalysis } from '../../model/statistics-data'
import { TelemetryMetricCard } from './telemetry-metric-card'
import { TelemetryHistoryChart } from './telemetry-history-chart'
import { TelemetryDevicesTable } from './telemetry-devices-table'
import { TelemetryEquipmentSection } from './telemetry-equipment-section'
export function ReportWidget({ analysis, kind, metricIndex }: { analysis?: AiStatisticsAnalysis | null; kind?: 'history' | 'feeders' | 'transformer' | 'rectifier'; metricIndex?: number }) {
  const { telemetry, error } = useReportTelemetry(analysis)
  if (error) return <p role="alert">{error}</p>
  if (metricIndex != null) return <TelemetryMetricCard metric={getReportMetrics(telemetry)[metricIndex]} />
  if (kind === 'history') return <TelemetryHistoryChart telemetry={telemetry} />
  if (kind === 'feeders') return <TelemetryDevicesTable telemetry={telemetry} />
  return <TelemetryEquipmentSection telemetry={telemetry} type={kind} />
}
