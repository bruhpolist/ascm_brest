import type { ReactNode } from 'react'
import { loadForecastMetrics, type AiStatisticsAnalysis } from '../../model/statistics-data'
import { StatisticsPageHeader } from '../statistics-page-header'
import { LoadForecastChartWidget } from './load-forecast-chart-widget'
import { LoadForecastFactorsSection } from './load-forecast-factors-section'
import { LoadForecastMetricCard } from './load-forecast-metric-card'
import { SubstationForecastSection } from './substation-forecast-section'

type LoadForecastTabProps = {
  actions?: ReactNode
  analysis?: AiStatisticsAnalysis | null
  analysisCompletedAt?: string | null
  periodEnd?: string
}

export function LoadForecastTab({ actions, analysis, analysisCompletedAt, periodEnd }: LoadForecastTabProps) {
  const currentTemperature = analysis?.summary?.currentTemperatureC
  const currentWeekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'long' }).format(new Date())
  const metrics = loadForecastMetrics.map((metric) => {
    if (metric.id === 'temperature' && typeof currentTemperature === 'number') {
      return {
        ...metric,
        description: 'Среднее значение по последнему ежедневному отчёту',
        value: `${currentTemperature > 0 ? '+' : ''}${currentTemperature.toFixed(1)}°C`,
      }
    }

    if (metric.id === 'weekday') {
      return {
        ...metric,
        description: 'Календарный фактор текущего прогноза',
        value: currentWeekday.charAt(0).toUpperCase() + currentWeekday.slice(1),
      }
    }

    if (metric.id === 'storm') {
      return {
        ...metric,
        description: 'Метеофактор не применяется без актуального прогноза',
        value: 'Нет данных',
      }
    }

    return { ...metric, value: 'Нет данных', description: 'Показатель отсутствует в отчёте' }
  })

  return (
    <section className="load-forecast-tab motion-section" aria-label="Прогноз нагрузки">
      <StatisticsPageHeader
        actions={actions}
        subtitle={periodEnd
          ? `Прогноз по отчёту ${new Intl.DateTimeFormat('ru-RU').format(new Date(`${periodEnd}T00:00:00`))}${analysisCompletedAt ? ` • обновлён ${new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(new Date(analysisCompletedAt))}` : ''}`
          : 'Прогнозирование по ежедневным отчётам'}
        title="Прогноз нагрузки"
      />

      <div className="load-forecast-metrics-grid">
        {metrics.map((metric) => (
          <LoadForecastMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <LoadForecastChartWidget
        insight={analysis?.loadForecast?.insight}
        periodSeries={analysis?.loadForecast?.periodSeries}
        series={analysis?.loadForecast?.series}
      />
      <LoadForecastFactorsSection />
      <SubstationForecastSection
        substations={analysis?.loadForecast?.substations?.length ? analysis.loadForecast.substations : undefined}
      />
    </section>
  )
}
