import type { ReactNode } from 'react'
import { CountUpNumber } from '../../../shared/ui/count-up-number'

type KpiCard = {
  title: string
  value: number
  Icon: () => ReactNode
  tone: 'blue' | 'violet' | 'green' | 'red'
  decimals?: number
  hint?: string
  unit?: string
  trend?: string
}

function DispatcherIcon() {
  return (
    <svg fill="none" height="16" viewBox="0 0 16 16" width="16" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.6667 14V12.6667C12.6667 11.9594 12.3857 11.2811 11.8856 10.781C11.3855 10.281 10.7073 10 10 10H6.00001C5.29277 10 4.61449 10.281 4.11439 10.781C3.61429 11.2811 3.33334 11.9594 3.33334 12.6667V14" stroke="#4C8EF7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.33333" />
      <path d="M8.00001 7.33333C9.47277 7.33333 10.6667 6.13943 10.6667 4.66667C10.6667 3.19391 9.47277 2 8.00001 2C6.52725 2 5.33334 3.19391 5.33334 4.66667C5.33334 6.13943 6.52725 7.33333 8.00001 7.33333Z" stroke="#4C8EF7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.33333" />
    </svg>
  )
}

function SubstationIcon() {
  return (
    <svg fill="none" height="14" viewBox="0 0 14 14" width="14" xmlns="http://www.w3.org/2000/svg">
      <path d="M2.33337 8.16656C2.22298 8.16693 2.11475 8.13598 2.02126 8.0773C1.92776 8.01861 1.85284 7.9346 1.80519 7.83502C1.75754 7.73545 1.73912 7.6244 1.75208 7.51478C1.76503 7.40515 1.80882 7.30145 1.87837 7.21572L7.65337 1.26572C7.69669 1.21572 7.75572 1.18193 7.82078 1.1699C7.88583 1.15787 7.95304 1.16832 8.01138 1.19952C8.06972 1.23072 8.11571 1.28083 8.14182 1.34162C8.16792 1.40241 8.17258 1.47027 8.15504 1.53406L7.03504 5.04572C7.00201 5.13411 6.99092 5.22919 7.00271 5.32281C7.01451 5.41643 7.04884 5.50579 7.10276 5.58322C7.15667 5.66066 7.22857 5.72386 7.31228 5.7674C7.39599 5.81094 7.48901 5.83353 7.58337 5.83322H11.6667C11.7771 5.83285 11.8853 5.8638 11.9788 5.92249C12.0723 5.98117 12.1472 6.06518 12.1949 6.16476C12.2425 6.26433 12.2609 6.37538 12.248 6.48501C12.235 6.59463 12.1912 6.69833 12.1217 6.78406L6.3467 12.7341C6.30338 12.7841 6.24435 12.8178 6.1793 12.8299C6.11424 12.8419 6.04703 12.8315 5.98869 12.8003C5.93036 12.7691 5.88436 12.719 5.85826 12.6582C5.83215 12.5974 5.82749 12.5295 5.84504 12.4657L6.96504 8.95406C6.99806 8.86567 7.00915 8.77059 6.99736 8.67697C6.98556 8.58335 6.95123 8.49399 6.89732 8.41656C6.8434 8.33912 6.7715 8.27592 6.68779 8.23238C6.60408 8.18884 6.51106 8.16625 6.4167 8.16656H2.33337Z" stroke="#155DFC" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
    </svg>
  )
}

function PowerIcon() {
  return (
    <svg fill="none" height="14" viewBox="0 0 14 14" width="14" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.8333 7.00008H11.3866C11.1317 6.99954 10.8836 7.08251 10.6803 7.23631C10.477 7.39011 10.3296 7.60628 10.2608 7.85175L8.88996 12.7284C8.88112 12.7587 8.8627 12.7853 8.83746 12.8042C8.81222 12.8232 8.78151 12.8334 8.74996 12.8334C8.71841 12.8334 8.6877 12.8232 8.66246 12.8042C8.63722 12.7853 8.61879 12.7587 8.60996 12.7284L5.38996 1.27175C5.38112 1.24146 5.3627 1.21485 5.33746 1.19591C5.31222 1.17698 5.28151 1.16675 5.24996 1.16675C5.21841 1.16675 5.1877 1.17698 5.16246 1.19591C5.13722 1.21485 5.11879 1.24146 5.10996 1.27175L3.73913 6.14841C3.67056 6.39292 3.5241 6.60838 3.32196 6.76209C3.11983 6.9158 2.87306 6.99935 2.61913 7.00008H1.16663" stroke="#9810FA" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
    </svg>
  )
}

function WorkIcon() {
  return (
    <svg fill="none" height="14" viewBox="0 0 14 14" width="14" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.7173 5.83345C12.9837 7.14087 12.7939 8.50011 12.1794 9.6845C11.5649 10.8689 10.563 11.8068 9.34069 12.3419C8.11839 12.877 6.74959 12.9768 5.46257 12.6248C4.17554 12.2728 3.04809 11.4903 2.26822 10.4076C1.48835 9.32496 1.10321 8.00767 1.17703 6.67542C1.25084 5.34318 1.77915 4.0765 2.67385 3.08663C3.56855 2.09676 4.77556 1.44353 6.0936 1.23588C7.41163 1.02823 8.76101 1.2787 9.91672 1.94553" stroke="#009966" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M5.25 6.41659L7 8.16659L12.8333 2.33325" stroke="#009966" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
    </svg>
  )
}

function SignalsIcon() {
  return (
    <svg fill="none" height="14" viewBox="0 0 14 14" width="14" xmlns="http://www.w3.org/2000/svg">
      <path d="M5.98962 12.25C6.09202 12.4273 6.2393 12.5746 6.41665 12.677C6.594 12.7794 6.79517 12.8333 6.99996 12.8333C7.20474 12.8333 7.40592 12.7794 7.58327 12.677C7.76061 12.5746 7.90789 12.4273 8.01029 12.25" stroke="#E7000B" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M1.90277 8.94025C1.82657 9.02377 1.77628 9.12764 1.75802 9.23922C1.73976 9.3508 1.75433 9.46528 1.79994 9.56873C1.84554 9.67219 1.92024 9.76016 2.01492 9.82194C2.10961 9.88373 2.22021 9.91667 2.33327 9.91675H11.6666C11.7797 9.91679 11.8903 9.88398 11.985 9.82231C12.0798 9.76064 12.1546 9.67277 12.2003 9.56938C12.246 9.46599 12.2607 9.35155 12.2426 9.23996C12.2245 9.12837 12.1744 9.02445 12.0983 8.94083C11.3224 8.14108 10.4999 7.29116 10.4999 4.66675C10.4999 3.73849 10.1312 2.84825 9.47481 2.19187C8.81844 1.5355 7.9282 1.16675 6.99994 1.16675C6.07168 1.16675 5.18144 1.5355 4.52507 2.19187C3.86869 2.84825 3.49994 3.73849 3.49994 4.66675C3.49994 7.29116 2.67686 8.14108 1.90277 8.94025Z" stroke="#E7000B" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
    </svg>
  )
}

function TrendIcon() {
  return (
    <svg fill="none" height="16" viewBox="0 0 16 16" width="16" xmlns="http://www.w3.org/2000/svg">
      <path d="M14.6666 4.66675L8.99998 10.3334L5.66665 7.00008L1.33331 11.3334" stroke="#009966" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.33333" />
      <path d="M10.6667 4.66675H14.6667V8.66675" stroke="#009966" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.33333" />
    </svg>
  )
}

const kpiCards: KpiCard[] = [
  {
    title: 'Всего подстанций',
    value: 8,
    hint: '5 в работе',
    Icon: SubstationIcon,
    tone: 'blue',
    trend: '+1 за месяц',
  },
  {
    title: 'Суммарная мощность',
    value: 770.8,
    decimals: 1,
    unit: 'МВА',
    Icon: PowerIcon,
    tone: 'violet',
    trend: '+2.4% за сутки',
  },
  {
    title: 'В работе',
    value: 8,
    hint: '1 с предупреждениями',
    Icon: WorkIcon,
    tone: 'green',
  },
  {
    title: 'Активных сигналов',
    value: 8,
    hint: '5 в работе',
    Icon: SignalsIcon,
    tone: 'red',
  },
]

export function OverviewSection() {
  return (
    <section className="overview-section">
      <article className="dispatcher-card">
        <div className="dispatcher-card__head">
          <div className="dispatcher-card__icon">
            <DispatcherIcon />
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
                <card.Icon />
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
                <TrendIcon />
                <span>{card.trend}</span>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  )
}
