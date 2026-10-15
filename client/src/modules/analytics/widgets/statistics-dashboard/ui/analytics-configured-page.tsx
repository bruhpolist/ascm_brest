import type { ReactNode } from 'react'
import { getAnalyticsWidget, type AnalyticsPageConfig, type AnalyticsWidgetId, type AnalyticsWidgetLayout } from '../../../model/analytics-config'
import type { AiStatisticsAnalysis } from '../model/statistics-data'
import { FeedersStatusPanel } from './feeders-status-panel'
import { LoadForecastChart } from './load-forecast-chart'
import { RepairsTab } from './repairs/repairs-tab'
import { RepairRecommendations } from './repairs/repair-recommendations'
import { RepairsList } from './repairs/repairs-list'
import { RepairsMetricCard } from './repairs/repairs-metric-card'
import { IncidentHistory } from './risks/incident-history'
import { RiskEquipmentTable } from './risks/risk-equipment-table'
import { RiskMetricCard } from './risks/risk-metric-card'
import { RiskRecommendations } from './risks/risk-recommendations'
import { RiskDistributionChart, RiskFactorsChart, RisksCharts } from './risks/risks-charts'
import { RisksTab } from './risks/risks-tab'
import { StatisticsPageHeader } from './statistics-page-header'
import { getStatisticsSummaryCards, StatisticsSummaryCard, StatisticsSummaryGrid } from './statistics-summary-grid'
import { SubstationLoadChart } from './substation-load-chart'
import { TelemetryDevicesTable } from './telemetry/telemetry-devices-table'
import { TelemetryEquipmentCard } from './telemetry/telemetry-equipment-card'
import { TelemetryTab } from './telemetry/telemetry-tab'
import { TelemetryHistoryChart } from './telemetry/telemetry-history-chart'
import { TelemetryMetricCard } from './telemetry/telemetry-metric-card'
import { WarningsPanel } from './warnings-panel'
import { WeatherCard } from './weather-card'
import {
  repairTasks,
  repairsMetrics,
  riskMetrics,
  telemetryEquipmentCards,
  telemetryMetrics,
  type RepairStatus,
  type RepairTask,
  type RiskMetric,
} from '../model/statistics-data'

type AnalyticsConfiguredPageProps = {
  actions?: ReactNode
  analysis?: AiStatisticsAnalysis | null
  analysisCompletedAt?: string | null
  page: AnalyticsPageConfig
  periodEnd?: string
}

function formatAnalysisDate(periodEnd?: string, completedAt?: string | null) {
  if (!periodEnd) return undefined
  const reportDate = new Intl.DateTimeFormat('ru-RU').format(new Date(`${periodEnd}T00:00:00`))
  const analysisDate = completedAt
    ? new Intl.DateTimeFormat('ru-RU', { day: '2-digit', hour: '2-digit', minute: '2-digit', month: '2-digit' }).format(new Date(completedAt))
    : null

  return `Данные отчета за ${reportDate}${analysisDate ? ` • ИИ-анализ ${analysisDate}` : ''}`
}

export function getAnalyticsConfiguredWidgetClassName(widgetId: AnalyticsWidgetId, layout?: AnalyticsWidgetLayout) {
  const defaultLayout = getAnalyticsWidget(widgetId)?.defaultLayout
  const width = layout?.width ?? defaultLayout?.width ?? 6
  const height = layout?.height ?? defaultLayout?.height ?? 3

  return [
    'analytics-configured-widget',
    `analytics-configured-widget--width-${width}`,
    `analytics-configured-widget--height-${height}`,
    width === 12 ? 'analytics-configured-widget--wide' : '',
  ].filter(Boolean).join(' ')
}

const summaryWidgetIndex: Partial<Record<AnalyticsWidgetId, number>> = {
  'summary-current-load': 0,
  'summary-risk': 1,
  'summary-feeders': 2,
  'summary-temperature': 3,
}

const telemetryMetricIndex: Partial<Record<AnalyticsWidgetId, number>> = {
  'telemetry-average-current': 0,
  'telemetry-average-voltage': 1,
  'telemetry-max-temperature': 2,
  'telemetry-total-power': 3,
}

const repairsMetricIndex: Partial<Record<AnalyticsWidgetId, number>> = {
  'repairs-planned': 0,
  'repairs-in-progress': 1,
  'repairs-completed': 2,
  'repairs-risk-reduction': 3,
}

const riskMetricIndex: Partial<Record<AnalyticsWidgetId, number>> = {
  'risk-overall': 0,
  'risk-critical-equipment': 1,
  'risk-max-failure': 2,
  'risk-incidents': 3,
}

function getPreparedRiskMetrics(analysis?: AiStatisticsAnalysis | null): RiskMetric[] {
  if (!analysis?.risks?.metrics?.length) return riskMetrics
  const metricById = new Map(analysis.risks.metrics.map((metric) => [metric.id, metric]))

  return riskMetrics.map((metric) => ({
    ...metric,
    ...(metricById.get(metric.id) ?? {}),
    icon: metric.icon,
    tone: metricById.get(metric.id)?.tone ?? metric.tone,
  }))
}

function renderReadonlyRepairList() {
  const noop = () => undefined
  const noopStatus = (_repair: RepairTask, _status: RepairStatus) => undefined

  return (
    <RepairsList
      onConfirm={noop}
      onDelete={noop}
      onEdit={noop}
      onOpenDetails={noop}
      onSetStatus={noopStatus}
      repairs={repairTasks}
    />
  )
}

export function renderAnalyticsConfiguredWidget(widgetId: AnalyticsWidgetId, analysis?: AiStatisticsAnalysis | null) {
  const summaryIndex = summaryWidgetIndex[widgetId]
  if (summaryIndex != null) {
    const card = getStatisticsSummaryCards(analysis)[summaryIndex]
    return card ? <StatisticsSummaryCard card={card} /> : null
  }

  const telemetryIndex = telemetryMetricIndex[widgetId]
  if (telemetryIndex != null) {
    const metric = telemetryMetrics[telemetryIndex]
    return metric ? <TelemetryMetricCard metric={metric} /> : null
  }

  const repairsIndex = repairsMetricIndex[widgetId]
  if (repairsIndex != null) {
    const metric = repairsMetrics[repairsIndex]
    return metric ? <RepairsMetricCard metric={metric} /> : null
  }

  const riskIndex = riskMetricIndex[widgetId]
  if (riskIndex != null) {
    const metric = getPreparedRiskMetrics(analysis)[riskIndex]
    return metric ? <RiskMetricCard metric={metric} /> : null
  }

  if (widgetId === 'summary') return <StatisticsSummaryGrid analysis={analysis} />
  if (widgetId === 'load-forecast') {
    return <LoadForecastChart periodSeries={analysis?.loadForecast?.periodSeries} series={analysis?.loadForecast?.series} />
  }
  if (widgetId === 'substation-load') {
    return <SubstationLoadChart substations={analysis?.loadForecast?.substations} />
  }
  if (widgetId === 'feeder-status') return <FeedersStatusPanel equipment={analysis?.risks?.equipment} />
  if (widgetId === 'risk-matrix') return <RisksTab analysis={analysis} />
  if (widgetId === 'risk-charts') {
    return (
      <RisksCharts
        distribution={analysis?.risks?.distribution}
        equipment={analysis?.risks?.equipment}
        factors={analysis?.risks?.factors}
      />
    )
  }
  if (widgetId === 'risk-distribution') {
    return <RiskDistributionChart distribution={analysis?.risks?.distribution} equipment={analysis?.risks?.equipment} />
  }
  if (widgetId === 'risk-factors') {
    return <RiskFactorsChart equipment={analysis?.risks?.equipment} factors={analysis?.risks?.factors} />
  }
  if (widgetId === 'risk-equipment') return <RiskEquipmentTable equipment={analysis?.risks?.equipment?.length ? analysis.risks.equipment : undefined} />
  if (widgetId === 'risk-recommendations') return <RiskRecommendations recommendations={analysis?.risks?.recommendations?.length ? analysis.risks.recommendations : undefined} />
  if (widgetId === 'incident-history') return <IncidentHistory />
  if (widgetId === 'repairs') return <RepairsTab analysis={analysis} />
  if (widgetId === 'repairs-recommendations') return <RepairRecommendations recommendations={analysis?.repairs?.recommendations?.length ? analysis.repairs.recommendations : undefined} />
  if (widgetId === 'repairs-list') return renderReadonlyRepairList()
  if (widgetId === 'telemetry') return <TelemetryTab />
  if (widgetId === 'telemetry-history') return <TelemetryHistoryChart />
  if (widgetId === 'telemetry-feeders') return <TelemetryDevicesTable />
  if (widgetId === 'telemetry-transformers') {
    return (
      <section className="telemetry-equipment-section">
        <div className="telemetry-equipment-section__column">
          <h2>Трансформаторы</h2>
          {telemetryEquipmentCards.filter((equipment) => equipment.type === 'transformer').map((equipment) => (
            <TelemetryEquipmentCard equipment={equipment} key={equipment.id} />
          ))}
        </div>
      </section>
    )
  }
  if (widgetId === 'telemetry-rectifiers') {
    return (
      <section className="telemetry-equipment-section">
        <div className="telemetry-equipment-section__column">
          <h2>Выпрямители</h2>
          {telemetryEquipmentCards.filter((equipment) => equipment.type === 'rectifier').map((equipment) => (
            <TelemetryEquipmentCard equipment={equipment} key={equipment.id} />
          ))}
        </div>
      </section>
    )
  }
  if (widgetId === 'weather') return <WeatherCard />
  if (widgetId === 'warnings') return <WarningsPanel warnings={analysis?.warnings?.upsert} />
  return null
}

export function AnalyticsConfiguredPage({
  actions,
  analysis,
  analysisCompletedAt,
  page,
  periodEnd,
}: AnalyticsConfiguredPageProps) {
  return (
    <section className="analytics-configured-page motion-section" aria-label={page.title}>
      <StatisticsPageHeader
        actions={actions}
        subtitle={formatAnalysisDate(periodEnd, analysisCompletedAt)}
        title={page.title}
      />

      <div className="analytics-configured-grid">
        {page.widgetIds.map((widgetId, index) => (
          <div
            className={getAnalyticsConfiguredWidgetClassName(widgetId, page.widgetLayouts?.[widgetId])}
            key={`${page.id}:${widgetId}:${index}`}
          >
            {renderAnalyticsConfiguredWidget(widgetId, analysis)}
          </div>
        ))}
      </div>
    </section>
  )
}
