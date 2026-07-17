import { CountUpNumber } from '../../../shared/ui/count-up-number'
import { statSummaryCards } from '../model/statistics-data'

export function StatisticsSummaryGrid() {
  return (
    <section className="statistics-summary-grid" aria-label="Общая статистика">
      {statSummaryCards.map((card) => {
        const Icon = card.icon
        const HintIcon = card.hintIcon

        return (
          <article className="statistics-summary-card" key={card.title}>
            <div>
              <span>{card.title}</span>
              <strong>
                {card.numericValue != null ? (
                  <>
                    {card.title === 'Температура' ? '+' : null}
                    <CountUpNumber value={card.numericValue} />
                  </>
                ) : (
                  card.valueText
                )}
                {card.unit ? <em>{card.unit}</em> : null}
              </strong>
              <small className={`statistics-summary-card__hint statistics-summary-card__hint--${card.tone}`}>
                <HintIcon aria-hidden="true" size={16} strokeWidth={2} />
                {card.hint}
              </small>
            </div>

            <span className={`statistics-summary-card__icon statistics-summary-card__icon--${card.tone}`}>
              <Icon aria-hidden="true" size={24} strokeWidth={2} />
            </span>
          </article>
        )
      })}
    </section>
  )
}
