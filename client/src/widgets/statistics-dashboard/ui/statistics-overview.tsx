import { FeedersStatusPanel } from './feeders-status-panel'
import { LoadForecastChart } from './load-forecast-chart'
import { StatisticsPageHeader } from './statistics-page-header'
import { StatisticsSummaryGrid } from './statistics-summary-grid'
import { SubstationLoadChart } from './substation-load-chart'
import { WarningsPanel } from './warnings-panel'
import { WeatherCard } from './weather-card'

export function StatisticsOverview() {
  return (
    <div className="statistics-overview motion-section">
      <StatisticsPageHeader />
      <StatisticsSummaryGrid />

      <div className="statistics-forecast-row">
        <LoadForecastChart />
        <WeatherCard />
      </div>

      <div className="statistics-split-row">
        <SubstationLoadChart />
        <FeedersStatusPanel />
      </div>

      <WarningsPanel />
    </div>
  )
}
