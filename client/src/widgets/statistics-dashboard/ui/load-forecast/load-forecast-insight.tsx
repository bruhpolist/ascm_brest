import { TrendingUp } from 'lucide-react'
import { loadForecastInsight } from '../../model/statistics-data'

export function LoadForecastInsight() {
  return (
    <div className="load-forecast-insight">
      <span className="load-forecast-insight__icon">
        <TrendingUp aria-hidden="true" size={24} strokeWidth={2} />
      </span>
      <div>
        <strong>{loadForecastInsight.title}</strong>
        <p>{loadForecastInsight.description}</p>
      </div>
    </div>
  )
}
