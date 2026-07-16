import { figmaAssets } from '../../../shared/config/figma-assets'
import { CountUpNumber } from '../../../shared/ui/count-up-number'

type KpiCard = {
  title: string
  value: number
  icon: string
  tone: 'blue' | 'violet' | 'green' | 'red'
  decimals?: number
  hint?: string
  unit?: string
  trend?: string
}

const kpiCards: KpiCard[] = [
  {
    title: 'Всего подстанций',
    value: 8,
    hint: '5 в работе',
    icon: figmaAssets.overview.stations,
    tone: 'blue',
    trend: '+1 за месяц',
  },
  {
    title: 'Суммарная мощность',
    value: 770.8,
    decimals: 1,
    unit: 'МВА',
    icon: figmaAssets.overview.power,
    tone: 'violet',
    trend: '+2.4% за сутки',
  },
  {
    title: 'В работе',
    value: 8,
    hint: '1 с предупреждениями',
    icon: figmaAssets.overview.work,
    tone: 'green',
  },
  {
    title: 'Активных сигналов',
    value: 8,
    hint: '5 в работе',
    icon: figmaAssets.overview.signals,
    tone: 'red',
  },
]

export function OverviewSection() {
  return (
    <section className="overview-section">
      <article className="dispatcher-card">
        <div className="dispatcher-card__head">
          <div className="dispatcher-card__icon">
            <img alt="" src={figmaAssets.overview.dispatcher} />
          </div>
          <div>
            <h2>Диспетчер</h2>
            <p>Видит: аварии, связь</p>
          </div>
        </div>

        <div className="dispatcher-card__rows">
          <div className="dispatcher-card__row">
            <span>Последний вход</span>
            <strong>Вчера 10:00</strong>
          </div>
          <div className="dispatcher-card__row">
            <span>Статус системы</span>
            <strong className="is-success">В норме</strong>
          </div>
          <div className="dispatcher-card__row">
            <span>Аварий сейчас</span>
            <strong className="is-danger">
              <CountUpNumber value={12} />
            </strong>
          </div>
        </div>

        <div className="dispatcher-card__progress">
          <div className="dispatcher-card__row dispatcher-card__row--compact">
            <span>Нагрузка</span>
            <strong>
              <CountUpNumber value={100} />%
            </strong>
          </div>
          <div className="dispatcher-card__track">
            <div className="dispatcher-card__value" />
          </div>
        </div>
      </article>

      <div className="overview-section__kpis">
        {kpiCards.map((card) => (
          <article className="kpi-card" key={card.title}>
            <div className="kpi-card__head">
              <span>{card.title}</span>
              <div className={`kpi-card__icon kpi-card__icon--${card.tone}`}>
                <img alt="" src={card.icon} />
              </div>
            </div>

            <div className="kpi-card__value-line">
              <strong>
                <CountUpNumber decimals={card.decimals} value={card.value} />
              </strong>
              {card.unit ? <em>{card.unit}</em> : null}
            </div>

            {card.hint ? <p className="kpi-card__hint">{card.hint}</p> : null}

            {card.trend ? (
              <div className="kpi-card__trend">
                <img alt="" src={figmaAssets.overview.trend} />
                <span>{card.trend}</span>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  )
}
