import type { RepairsMetric } from '../../model/statistics-data'

type RepairsMetricCardProps = {
  metric: RepairsMetric
}

export function RepairsMetricCard({ metric }: RepairsMetricCardProps) {
  const Icon = metric.icon

  return (
    <article className="repairs-metric-card">
      <div>
        <span>{metric.label}</span>
        <strong>{metric.value}</strong>
        <p className={`repairs-metric-card__hint repairs-metric-card__hint--${metric.tone}`}>{metric.hint}</p>
      </div>
      <span className={`repairs-metric-card__icon repairs-metric-card__icon--${metric.tone}`}>
        <Icon aria-hidden="true" size={24} strokeWidth={2} />
      </span>
    </article>
  )
}
