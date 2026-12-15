import { AlertTriangle } from 'lucide-react'

type RiskRecommendationsProps = {
  recommendations?: string[]
}

export function RiskRecommendations({ recommendations = [] }: RiskRecommendationsProps) {
  return (
    <section className="risk-recommendations-section">
      <AlertTriangle aria-hidden="true" size={24} strokeWidth={2} />
      <div>
        <h3>Рекомендации по снижению рисков</h3>
        {!recommendations.length && <p>Рекомендации ИИ пока не получены.</p>}
        <ul>
          {recommendations.map((recommendation) => (
            <li key={recommendation}>{recommendation}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
