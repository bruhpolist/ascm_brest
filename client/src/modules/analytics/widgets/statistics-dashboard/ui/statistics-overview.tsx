import type { ReactNode } from 'react'
import type { AiStatisticsAnalysis } from '../model/statistics-data'
import { FeedersStatusPanel } from './feeders-status-panel'
import { LoadForecastChart } from './load-forecast-chart'
import { StatisticsPageHeader } from './statistics-page-header'
import { StatisticsSummaryGrid } from './statistics-summary-grid'
import { SubstationLoadChart } from './substation-load-chart'
import { WarningsPanel } from './warnings-panel'
import { WeatherCard } from './weather-card'

type StatisticsOverviewProps = {
  actions?: ReactNode
  analysis?: AiStatisticsAnalysis | null
  analysisCompletedAt?: string | null
  periodEnd?: string
}

function formatAnalysisDate(periodEnd?: string, completedAt?: string | null) {
  if (!periodEnd) return undefined
  const reportDate = new Intl.DateTimeFormat('ru-RU').format(new Date(`${periodEnd}T00:00:00`))
  const analysisDate = completedAt
    ? new Intl.DateTimeFormat('ru-RU', { day: '2-digit', hour: '2-digit', minute: '2-digit', month: '2-digit' }).format(new Date(completedAt))
    : null
  return `Данные отчёта за ${reportDate}${analysisDate ? ` • ИИ-анализ ${analysisDate}` : ''}`
}

export function StatisticsOverview({ actions, analysis, analysisCompletedAt, periodEnd }: StatisticsOverviewProps) {
  return (
    <div className="statistics-overview motion-section">
      <StatisticsPageHeader actions={actions} subtitle={formatAnalysisDate(periodEnd, analysisCompletedAt)} />
      <StatisticsSummaryGrid analysis={analysis} />

      <div className="statistics-forecast-row">
        <LoadForecastChart periodSeries={analysis?.loadForecast?.periodSeries} series={analysis?.loadForecast?.series} />
        <WeatherCard />
      </div>

      <div className="statistics-split-row">
        <SubstationLoadChart substations={analysis?.loadForecast?.substations} />
        <FeedersStatusPanel equipment={analysis?.risks?.equipment} />
      </div>

      <WarningsPanel warnings={analysis?.warnings?.upsert} />
    </div>
  )
}
