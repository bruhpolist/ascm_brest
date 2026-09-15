import type { StatisticsTab, StatisticsTabId } from '../model/statistics-data'
import { statisticsTabs } from '../model/statistics-data'

type StatisticsTabsProps = {
  activeTab: StatisticsTabId
  onTabChange: (tab: StatisticsTabId) => void
  tabs?: StatisticsTab[]
}

export function StatisticsTabs({ activeTab, onTabChange, tabs = statisticsTabs }: StatisticsTabsProps) {
  return (
    <nav className="statistics-tabs" aria-label="Разделы статистики">
      {tabs.map((tab) => {
        const Icon = tab.icon
        const isActive = tab.id === activeTab

        return (
          <button
            className={isActive ? 'statistics-tabs__button statistics-tabs__button--active' : 'statistics-tabs__button'}
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            type="button"
          >
            <Icon aria-hidden="true" size={18} strokeWidth={2} />
            <span>{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
