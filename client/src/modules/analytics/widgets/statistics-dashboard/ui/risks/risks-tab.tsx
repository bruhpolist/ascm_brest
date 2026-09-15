import { riskMetrics, type AiStatisticsAnalysis, type RiskMetric } from '../../model/statistics-data'
import { IncidentHistory } from './incident-history'
import { RiskEquipmentTable } from './risk-equipment-table'
import { RiskMetricCard } from './risk-metric-card'
import { RiskRecommendations } from './risk-recommendations'
import { RisksCharts } from './risks-charts'

type RisksTabProps = {
  analysis?: AiStatisticsAnalysis | null
}

function getRiskMetrics(analysis?: AiStatisticsAnalysis | null): RiskMetric[] {
  if (!analysis?.risks?.metrics?.length) return riskMetrics
  const metricById = new Map(analysis.risks.metrics.map((metric) => [metric.id, metric]))

  return riskMetrics.map((metric) => ({
    ...metric,
    ...(metricById.get(metric.id) ?? {}),
    icon: metric.icon,
    tone: metricById.get(metric.id)?.tone ?? metric.tone,
  }))
}

export function RisksTab({ analysis }: RisksTabProps) {
  const preparedRiskMetrics = getRiskMetrics(analysis)

  return (
    <section className="risks-tab motion-section" aria-label="Риски и аварии">
      <header className="risks-page-header">
        <h1>Риски и прогноз аварий</h1>
        <p>Оценка вероятности отказа оборудования и рекомендации</p>
      </header>

      <div className="risk-metrics-grid">
        {preparedRiskMetrics.map((metric) => (
          <RiskMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <RisksCharts
        distribution={analysis?.risks?.distribution}
        equipment={analysis?.risks?.equipment}
        factors={analysis?.risks?.factors}
      />
      <RiskEquipmentTable equipment={analysis?.risks?.equipment?.length ? analysis.risks.equipment : undefined} />
      <IncidentHistory />
      <RiskRecommendations recommendations={analysis?.risks?.recommendations?.length ? analysis.risks.recommendations : undefined} />
    </section>
  )
}
