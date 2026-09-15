import { TrendingUp } from 'lucide-react'
import { loadForecastInsight } from '../../model/statistics-data'

type LoadForecastInsightProps = {
  insight?: {
    description: string
    title: string
  }
}

export function LoadForecastInsight({ insight = loadForecastInsight }: LoadForecastInsightProps) {
  return (
    <div className="load-forecast-insight">
      <span className="load-forecast-insight__icon">
        <TrendingUp aria-hidden="true" size={24} strokeWidth={2} />
      </span>
      <div>
        <strong>{insight.title}</strong>
        <p>{insight.description}</p>
      </div>
    </div>
  )
}
