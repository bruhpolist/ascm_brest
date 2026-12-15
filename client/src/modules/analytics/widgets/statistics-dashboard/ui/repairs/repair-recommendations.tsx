import { AlertCircle, CalendarDays, Clock3 } from 'lucide-react'
import { type RepairRecommendation } from '../../model/statistics-data'

const recommendationTone: Record<RepairRecommendation['priority'], string> = {
  Высокий: 'orange',
  Срочно: 'red',
  Средний: 'yellow',
}

type RepairRecommendationsProps = {
  recommendations?: RepairRecommendation[]
}

export function RepairRecommendations({ recommendations = [] }: RepairRecommendationsProps) {
  return (
    <section className="repair-recommendations motion-section">
      <header>
        <AlertCircle aria-hidden="true" size={20} strokeWidth={2} />
        <h2>Рекомендации по планированию</h2>
      </header>

      {!recommendations.length && <p>Рекомендации по ремонтам пока не получены.</p>}
      <div className="repair-recommendations__grid">
        {recommendations.map((recommendation) => (
          <article className="repair-recommendation-card" key={recommendation.id}>
            <div className="repair-recommendation-card__top">
              <strong>{recommendation.equipment}</strong>
              <span className={`repair-recommendation-card__badge repair-recommendation-card__badge--${recommendationTone[recommendation.priority] ?? 'yellow'}`}>
                {recommendation.priority}
              </span>
            </div>
            <p>{recommendation.reason}</p>
            <dl>
              <div>
                <CalendarDays aria-hidden="true" size={12} strokeWidth={2} />
                <dd>{recommendation.date}</dd>
              </div>
              <div>
                <Clock3 aria-hidden="true" size={12} strokeWidth={2} />
                <dd>{recommendation.time}</dd>
              </div>
            </dl>
            <em>{recommendation.effect}</em>
          </article>
        ))}
      </div>
    </section>
  )
}
