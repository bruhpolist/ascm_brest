import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { StatisticsTabId } from '../model/statistics-data'
import { statisticsTabs } from '../model/statistics-data'
import { LoadForecastTab } from './load-forecast/load-forecast-tab'
import { RepairsTab } from './repairs/repairs-tab'
import { RisksTab } from './risks/risks-tab'
import { StatisticsOverview } from './statistics-overview'
import { StatisticsTabs } from './statistics-tabs'
import { TelemetryTab } from './telemetry/telemetry-tab'
import { WeatherTab } from './weather/weather-tab'
import { WarningsTab } from './warnings/warnings-tab'

export function StatisticsDashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = statisticsTabs.some((tab) => tab.id === searchParams.get('tab'))
    ? searchParams.get('tab') as StatisticsTabId
    : 'overview'
  const [activeTab, setActiveTab] = useState<StatisticsTabId>(initialTab)
  const currentTab = statisticsTabs.find((tab) => tab.id === activeTab) ?? statisticsTabs[0]

  function handleTabChange(tabId: StatisticsTabId) {
    setActiveTab(tabId)
    setSearchParams((currentParams) => {
      const nextParams = new URLSearchParams(currentParams)
      nextParams.set('tab', tabId)
      nextParams.delete('action')
      return nextParams
    })
  }

  return (
    <div className="statistics-dashboard">
      <StatisticsTabs activeTab={activeTab} onTabChange={handleTabChange} />

      {activeTab === 'overview' ? (
        <StatisticsOverview key={activeTab} />
      ) : activeTab === 'load-forecast' ? (
        <LoadForecastTab key={activeTab} />
      ) : activeTab === 'risks' ? (
        <RisksTab key={activeTab} />
      ) : activeTab === 'repairs' ? (
        <RepairsTab key={activeTab} />
      ) : activeTab === 'telemetry' ? (
        <TelemetryTab key={activeTab} />
      ) : activeTab === 'weather' ? (
        <WeatherTab key={activeTab} />
      ) : activeTab === 'warnings' ? (
        <WarningsTab key={activeTab} />
      ) : (
        <section className="statistics-tab-placeholder motion-section" key={activeTab}>
          <h1>{currentTab.label}</h1>
          <p>Раздел будет отображаться здесь после подключения соответствующей аналитики.</p>
        </section>
      )}
    </div>
  )
}
