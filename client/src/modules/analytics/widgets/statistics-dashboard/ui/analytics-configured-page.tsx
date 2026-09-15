import type { ReactNode } from 'react'
import type { AnalyticsPageConfig, AnalyticsWidgetId } from '../../../model/analytics-config'
import type { AiStatisticsAnalysis } from '../model/statistics-data'
import { FeedersStatusPanel } from './feeders-status-panel'
import { LoadForecastChart } from './load-forecast-chart'
import { RepairsTab } from './repairs/repairs-tab'
import { IncidentHistory } from './risks/incident-history'
import { RisksTab } from './risks/risks-tab'
import { StatisticsPageHeader } from './statistics-page-header'
import { StatisticsSummaryGrid } from './statistics-summary-grid'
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

function getWidgetClassName(widgetId: AnalyticsWidgetId) {
  if (widgetId === 'summary') return 'analytics-configured-widget analytics-configured-widget--wide'
  if (widgetId === 'load-forecast') return 'analytics-configured-widget analytics-configured-widget--wide'
  if (widgetId === 'risk-matrix') return 'analytics-configured-widget analytics-configured-widget--wide'
  if (widgetId === 'repairs') return 'analytics-configured-widget analytics-configured-widget--wide'
  if (widgetId === 'telemetry') return 'analytics-configured-widget analytics-configured-widget--wide'
  if (widgetId === 'warnings') return 'analytics-configured-widget analytics-configured-widget--wide'
  return 'analytics-configured-widget'
}

function renderWidget(widgetId: AnalyticsWidgetId, analysis?: AiStatisticsAnalysis | null) {
  if (widgetId === 'summary') return <StatisticsSummaryGrid analysis={analysis} />
  if (widgetId === 'load-forecast') {
    return <LoadForecastChart periodSeries={analysis?.loadForecast?.periodSeries} series={analysis?.loadForecast?.series} />
  }
  if (widgetId === 'substation-load') {
    return <SubstationLoadChart substations={analysis?.loadForecast?.substations} />
  }
  if (widgetId === 'feeder-status') return <FeedersStatusPanel equipment={analysis?.risks?.equipment} />
  if (widgetId === 'risk-matrix') return <RisksTab analysis={analysis} />
  if (widgetId === 'incident-history') return <IncidentHistory />
  if (widgetId === 'repairs') return <RepairsTab analysis={analysis} />
  if (widgetId === 'telemetry') return <TelemetryTab />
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
          <div className={getWidgetClassName(widgetId)} key={`${page.id}:${widgetId}:${index}`}>
            {renderWidget(widgetId, analysis)}
          </div>
        ))}
      </div>
    </section>
  )
}
