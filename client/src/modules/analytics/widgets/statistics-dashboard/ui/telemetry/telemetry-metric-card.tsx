import type { TelemetryMetric } from '../../model/statistics-data'

type TelemetryMetricCardProps = {
  metric: TelemetryMetric
}

export function TelemetryMetricCard({ metric }: TelemetryMetricCardProps) {
  const Icon = metric.icon

  return (
    <article className={`telemetry-metric-card telemetry-metric-card--${metric.tone}`}>
      <span className="telemetry-metric-card__icon">
        <Icon aria-hidden="true" size={20} strokeWidth={2} />
      </span>
      <div>
        <span>{metric.label}</span>
        <strong>{metric.value}</strong>
        <p>{metric.hint}</p>
      </div>
    </article>
  )
}
