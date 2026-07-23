import { loadForecastMetrics } from '../../model/statistics-data'
import { StatisticsPageHeader } from '../statistics-page-header'
import { LoadForecastChartWidget } from './load-forecast-chart-widget'
import { LoadForecastFactorsSection } from './load-forecast-factors-section'
import { LoadForecastMetricCard } from './load-forecast-metric-card'
import { SubstationForecastSection } from './substation-forecast-section'

export function LoadForecastTab() {
  return (
    <section className="load-forecast-tab motion-section" aria-label="Прогноз нагрузки">
      <StatisticsPageHeader
        subtitle="Прогнозирование с учётом метеоданных и исторических показателей"
        title="Прогноз нагрузки"
      />

      <div className="load-forecast-metrics-grid">
        {loadForecastMetrics.map((metric) => (
          <LoadForecastMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <LoadForecastChartWidget />
      <LoadForecastFactorsSection />
      <SubstationForecastSection />
    </section>
  )
}
