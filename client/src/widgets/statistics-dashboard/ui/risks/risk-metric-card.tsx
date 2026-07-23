import type { RiskMetric } from '../../model/statistics-data'

type RiskMetricCardProps = {
  metric: RiskMetric
}

export function RiskMetricCard({ metric }: RiskMetricCardProps) {
  const Icon = metric.icon

  return (
    <article className={`risk-metric-card risk-metric-card--${metric.tone}`}>
      <div>
        <span>{metric.label}</span>
        <strong>{metric.value}</strong>
        <p>{metric.hint}</p>
      </div>
      <span className="risk-metric-card__icon">
        <Icon aria-hidden="true" size={24} strokeWidth={2} />
      </span>
    </article>
  )
}
