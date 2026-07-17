import { useState } from 'react'
import type { StatisticsTabId } from '../model/statistics-data'
import { statisticsTabs } from '../model/statistics-data'
import { StatisticsOverview } from './statistics-overview'
import { StatisticsTabs } from './statistics-tabs'

export function StatisticsDashboard() {
  const [activeTab, setActiveTab] = useState<StatisticsTabId>('overview')
  const currentTab = statisticsTabs.find((tab) => tab.id === activeTab) ?? statisticsTabs[0]

  return (
    <div className="statistics-dashboard">
      <StatisticsTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {activeTab === 'overview' ? (
        <StatisticsOverview key={activeTab} />
      ) : (
        <section className="statistics-tab-placeholder motion-section" key={activeTab}>
          <h1>{currentTab.label}</h1>
          <p>Раздел будет отображаться здесь после подключения соответствующей аналитики.</p>
        </section>
      )}
    </div>
  )
}
