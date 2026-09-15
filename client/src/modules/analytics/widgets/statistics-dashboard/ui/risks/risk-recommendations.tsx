import { AlertTriangle } from 'lucide-react'
import { riskRecommendations } from '../../model/statistics-data'

type RiskRecommendationsProps = {
  recommendations?: string[]
}

export function RiskRecommendations({ recommendations = riskRecommendations }: RiskRecommendationsProps) {
  return (
    <section className="risk-recommendations-section">
      <AlertTriangle aria-hidden="true" size={24} strokeWidth={2} />
      <div>
        <h3>Рекомендации по снижению рисков</h3>
        <ul>
          {recommendations.map((recommendation) => (
            <li key={recommendation}>{recommendation}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
