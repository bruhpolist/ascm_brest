import type { LoadForecastMetric } from '../../model/statistics-data'

type LoadForecastMetricCardProps = {
  metric: LoadForecastMetric
}

export function LoadForecastMetricCard({ metric }: LoadForecastMetricCardProps) {
  const Icon = metric.icon

  return (
    <article className="load-forecast-metric">
      <div>
        <span>{metric.label}</span>
        <strong>{metric.value}</strong>
        <p>{metric.description}</p>
      </div>

      <span className={`load-forecast-metric__icon load-forecast-metric__icon--${metric.tone}`}>
        <Icon aria-hidden="true" size={22} strokeWidth={2} />
      </span>
    </article>
  )
}
