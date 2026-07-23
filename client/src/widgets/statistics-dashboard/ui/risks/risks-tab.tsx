import { riskMetrics } from '../../model/statistics-data'
import { IncidentHistory } from './incident-history'
import { RiskEquipmentTable } from './risk-equipment-table'
import { RiskMetricCard } from './risk-metric-card'
import { RiskRecommendations } from './risk-recommendations'
import { RisksCharts } from './risks-charts'

export function RisksTab() {
  return (
    <section className="risks-tab motion-section" aria-label="Риски и аварии">
      <header className="risks-page-header">
        <h1>Риски и прогноз аварий</h1>
        <p>Оценка вероятности отказа оборудования и рекомендации</p>
      </header>

      <div className="risk-metrics-grid">
        {riskMetrics.map((metric) => (
          <RiskMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <RisksCharts />
      <RiskEquipmentTable />
      <IncidentHistory />
      <RiskRecommendations />
    </section>
  )
}
