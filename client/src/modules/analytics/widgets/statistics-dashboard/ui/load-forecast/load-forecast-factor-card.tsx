import type { LoadForecastFactor } from '../../model/statistics-data'

type LoadForecastFactorCardProps = {
  factor: LoadForecastFactor
}

export function LoadForecastFactorCard({ factor }: LoadForecastFactorCardProps) {
  const Icon = factor.icon

  return (
    <article className="load-forecast-factor-card">
      <span className={`load-forecast-factor-card__icon load-forecast-factor-card__icon--${factor.tone}`}>
        <Icon aria-hidden="true" size={20} strokeWidth={2} />
      </span>
      <div>
        <span>{factor.title}</span>
        <strong>{factor.value}</strong>
        <p>{factor.description}</p>
      </div>
    </article>
  )
}
