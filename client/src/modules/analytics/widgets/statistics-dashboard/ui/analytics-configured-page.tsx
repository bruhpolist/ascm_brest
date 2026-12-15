import { ReportWidget } from './telemetry/report-widget'
import { getPreparedRiskMetrics, useReportTelemetry } from '../model/report-analytics'
import { RepairMetricWidget } from './repairs/repair-metric-widget'
import type { CSSProperties, ReactNode } from 'react'
import { AnalyticsWidgetGrid, AnalyticsWidgetSurface } from '../../../ui/analytics-widget-grid'
import { widgetLayout } from '../../../model/builder-layout'
import { type AnalyticsPageConfig, type AnalyticsWidgetId } from '../../../model/analytics-config'
import type { AiStatisticsAnalysis } from '../model/statistics-data'
import { FeedersStatusPanel } from './feeders-status-panel'
import { LoadForecastChart } from './load-forecast-chart'
import { RepairsTab } from './repairs/repairs-tab'
import { RepairRecommendations } from './repairs/repair-recommendations'
import { IncidentHistory } from './risks/incident-history'
import { RiskEquipmentTable } from './risks/risk-equipment-table'
import { RiskMetricCard } from './risks/risk-metric-card'
import { RiskRecommendations } from './risks/risk-recommendations'
import { RiskDistributionChart, RiskFactorsChart, RisksCharts } from './risks/risks-charts'
import { RisksTab } from './risks/risks-tab'
import { StatisticsPageHeader } from './statistics-page-header'
import { getStatisticsSummaryCards, StatisticsSummaryCard, StatisticsSummaryGrid } from './statistics-summary-grid'
import { SubstationLoadChart } from './substation-load-chart'
import { TelemetryTab } from './telemetry/telemetry-tab'
import { WarningsPanel } from './warnings-panel'
import { WeatherCard } from './weather-card'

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

function ConfiguredRiskMetric({ analysis, index }: { analysis?: AiStatisticsAnalysis | null; index: number }) {
  const { telemetry } = useReportTelemetry(analysis)
  const metric = getPreparedRiskMetrics(analysis, telemetry?.incidents)[index]
  return metric ? <RiskMetricCard metric={metric} /> : null
}

export function renderAnalyticsConfiguredWidget(widgetId: AnalyticsWidgetId, analysis?: AiStatisticsAnalysis | null) {
  const summaryIndex = summaryWidgetIndex[widgetId]
  if (summaryIndex != null) {
    const card = getStatisticsSummaryCards(analysis)[summaryIndex]
    return card ? <StatisticsSummaryCard card={card} /> : null
  }

  const telemetryIndex = telemetryMetricIndex[widgetId]
  if (telemetryIndex != null) {
    return <ReportWidget analysis={analysis} metricIndex={telemetryIndex} />
  }

  const repairsIndex = repairsMetricIndex[widgetId]
  if (repairsIndex != null) return <RepairMetricWidget index={repairsIndex} />

  const riskIndex = riskMetricIndex[widgetId]
  if (riskIndex != null) return <ConfiguredRiskMetric analysis={analysis} index={riskIndex} />

  if (widgetId === 'summary') return <StatisticsSummaryGrid analysis={analysis} />
  if (widgetId === 'load-forecast') {
    return <LoadForecastChart analysis={analysis} />
  }
  if (widgetId === 'substation-load') {
    return <SubstationLoadChart substations={analysis?.loadForecast?.substations} />
  }
  if (widgetId === 'feeder-status') return <FeedersStatusPanel analysis={analysis} />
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
  if (widgetId === 'repairs-list') return <RepairsTab analysis={analysis} />
  if (widgetId === 'telemetry') return <TelemetryTab analysis={analysis} />
  if (widgetId === 'telemetry-history') return <ReportWidget analysis={analysis} kind="history" />
  if (widgetId === 'telemetry-feeders') return <ReportWidget analysis={analysis} kind="feeders" />
  if (widgetId === 'telemetry-transformers') return <ReportWidget analysis={analysis} kind="transformer" />
  if (widgetId === 'telemetry-rectifiers') return <ReportWidget analysis={analysis} kind="rectifier" />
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

      {page.description ? <p className="analytics-section-description">{page.description}</p> : null}
      <AnalyticsWidgetGrid>
        {page.widgetIds.map((widgetId, index) => (
          <div
            className="analytics-widget-cell"
            style={{ '--widget-width': widgetLayout(widgetId, page.widgetLayouts?.[widgetId]).width } as CSSProperties}
            key={`${page.id}:${widgetId}:${index}`}
          >
            <AnalyticsWidgetSurface id={widgetId} layout={page.widgetLayouts?.[widgetId]}>
              {renderAnalyticsConfiguredWidget(widgetId, analysis)}
            </AnalyticsWidgetSurface>
          </div>
        ))}
      </AnalyticsWidgetGrid>
    </section>
  )
}
