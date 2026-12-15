import { CountUpNumber } from '../../../../../shared/ui/count-up-number'
import { statSummaryCards, type AiStatisticsAnalysis, type StatSummaryCard } from '../model/statistics-data'

type StatisticsSummaryGridProps = {
  analysis?: AiStatisticsAnalysis | null
}

function getRiskLabel(value: string | undefined) {
  if (value === 'low') return 'Низкий'
  if (value === 'medium') return 'Средний'
  if (value === 'high') return 'Высокий'
  if (value === 'critical') return 'Критический'
  return value ?? 'Средний'
}

export function getStatisticsSummaryCards(analysis?: AiStatisticsAnalysis | null): StatSummaryCard[] {
  if (!analysis?.summary) return statSummaryCards.map(card => ({ ...card, valueText: 'Нет данных', numericValue: undefined, unit: '', hint: 'Анализ не получен' }))

  return statSummaryCards.map((template) => {
    const card = { ...template, valueText: 'Нет данных', numericValue: undefined as number | undefined, unit: template.unit, hint: 'Нет данных в отчёте' }
    if (card.title === 'Текущая нагрузка' && typeof analysis.summary?.currentLoadMw === 'number') {
      return {
        ...card,
        numericValue: analysis.summary.currentLoadMw,
        valueText: analysis.summary.currentLoadMw.toLocaleString('ru-RU'),
        hint: typeof analysis.summary.loadTrendPercent === 'number' ? `${analysis.summary.loadTrendPercent > 0 ? '+' : ''}${analysis.summary.loadTrendPercent}% к тренду` : card.hint,
      }
    }

    if (card.title === 'Риск аварии') {
      const riskIndex = typeof analysis.summary?.riskIndex === 'number' ? `Индекс: ${analysis.summary.riskIndex}/100` : card.hint

      return {
        ...card,
        hint: riskIndex,
        tone: analysis.summary?.overallRisk === 'critical' || analysis.summary?.overallRisk === 'high' ? 'red' : card.tone,
        valueText: getRiskLabel(analysis.summary?.overallRisk),
      }
    }

    if (card.title === 'Активные фидеры' && typeof analysis.summary?.activeFeeders === 'number' && typeof analysis.summary?.totalFeeders === 'number') {
      const availability = Math.round((analysis.summary.activeFeeders / Math.max(1, analysis.summary.totalFeeders)) * 100)

      return {
        ...card,
        hint: `${availability}% доступность`,
        valueText: `${analysis.summary.activeFeeders} / ${analysis.summary.totalFeeders}`,
      }
    }

    if (card.title === 'Температура' && typeof analysis.summary?.currentTemperatureC === 'number') {
      return {
        ...card,
        hint: 'Среднее по последнему отчёту',
        numericValue: Number(analysis.summary.currentTemperatureC.toFixed(1)),
        valueText: analysis.summary.currentTemperatureC.toLocaleString('ru-RU'),
      }
    }

    return card
  })
}

export function StatisticsSummaryGrid({ analysis }: StatisticsSummaryGridProps) {
  const cards = getStatisticsSummaryCards(analysis)

  return (
    <section className="statistics-summary-grid" aria-label="Общая статистика">
      {cards.map((card) => <StatisticsSummaryCard card={card} key={card.title} />)}
    </section>
  )
}

type StatisticsSummaryCardProps = {
  card: StatSummaryCard
}

export function StatisticsSummaryCard({ card }: StatisticsSummaryCardProps) {
  const Icon = card.icon
  const HintIcon = card.hintIcon

  return (
    <article className="statistics-summary-card">
      <div>
        <span>{card.title}</span>
        <strong>
          {card.numericValue != null ? (
            <>
              {card.title === 'Температура' && card.numericValue > 0 ? '+' : null}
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
}
