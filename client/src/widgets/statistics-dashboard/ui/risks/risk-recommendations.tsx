import { AlertTriangle } from 'lucide-react'
import { riskRecommendations } from '../../model/statistics-data'

export function RiskRecommendations() {
  return (
    <section className="risk-recommendations-section">
      <AlertTriangle aria-hidden="true" size={24} strokeWidth={2} />
      <div>
        <h3>Рекомендации по снижению рисков</h3>
        <ul>
          {riskRecommendations.map((recommendation) => (
            <li key={recommendation}>{recommendation}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
