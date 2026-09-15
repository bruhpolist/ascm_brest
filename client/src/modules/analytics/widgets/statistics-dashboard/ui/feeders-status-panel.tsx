import { ExternalLink, ThermometerSun, Wrench } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { feederStatusLabels, feeders, type Feeder, type FeederStatus, type RiskEquipment } from '../model/statistics-data'

type FeedersStatusPanelProps = {
  equipment?: RiskEquipment[]
}

function getStatus(level: RiskEquipment['level']): FeederStatus {
  if (level === 'critical' || level === 'high') return 'critical'
  if (level === 'medium') return 'warning'
  return 'normal'
}

function parseFactorNumber(factors: string[], pattern: RegExp) {
  const factor = factors.find((item) => pattern.test(item))
  if (!factor) return null
  const match = factor.match(/(\d+(?:[.,]\d+)?)/)
  return match ? Number(match[1].replace(',', '.')) : null
}

function getFeeders(equipment?: RiskEquipment[]): Feeder[] {
  const aiFeeders = equipment
    ?.filter((item) => /фидер|лв|line|feeder/i.test(`${item.name} ${item.type}`))
    .slice(0, 5)
    .map((item) => ({
      current: parseFactorNumber(item.factors, /ток|current|а/i) ?? Math.round(item.riskIndex * 2),
      id: item.name,
      status: getStatus(item.level),
      substation: item.location,
      temperature: parseFactorNumber(item.factors, /темп|temperature|°c/i) ?? Math.round(28 + item.riskIndex / 2),
    }))

  return aiFeeders?.length ? aiFeeders : feeders
}

export function FeedersStatusPanel({ equipment }: FeedersStatusPanelProps) {
  const navigate = useNavigate()
  const preparedFeeders = getFeeders(equipment)

  function openDevice(feeder: Feeder) {
    const reference = [feeder.substation, feeder.id].filter(Boolean).join('/')
    navigate(`/devices/${encodeURIComponent(reference || feeder.id)}`)
  }

  function openRepair(feeder: Feeder) {
    const params = new URLSearchParams({
      action: 'create-repair',
      equipment: feeder.id,
      impact: `Возможное временное отключение ${feeder.id} с перераспределением нагрузки.`,
      priority: feeder.status === 'critical' ? 'Критический' : feeder.status === 'warning' ? 'Высокий' : 'Средний',
      reason: `Проверка по статистике: ток ${feeder.current} А, температура ${feeder.temperature}°C.`,
      repairType: 'Осмотр',
      tab: 'repairs',
    })

    if (feeder.substation) {
      params.set('substation', feeder.substation)
    }

    navigate(`/statistics?${params.toString()}`)
  }

  return (
    <section className="statistics-panel statistics-half-panel">
      <h2>Состояние фидеров</h2>

      <div className="feeders-list">
        {preparedFeeders.map((feeder) => (
          <div className="feeders-list__row" key={feeder.id}>
            <div className="feeders-list__name">
              <span className={`feeders-list__dot feeders-list__dot--${feeder.status}`} />
              <span className="feeders-list__title">
                <strong>{feeder.id}</strong>
                <small>{feeder.substation ?? 'ТП не определена'}</small>
              </span>
            </div>

            <div className="feeders-list__meta">
              <span>{feeder.current}А</span>
              <span className={feeder.status === 'critical' ? 'is-critical' : ''}>
                <ThermometerSun aria-hidden="true" size={16} strokeWidth={2} />
                {feeder.temperature}°C
              </span>
              <em className={`feeders-list__badge feeders-list__badge--${feeder.status}`}>
                {feederStatusLabels[feeder.status]}
              </em>
              <span className="feeders-list__actions">
                <button aria-label={`Открыть устройство ${feeder.id}`} onClick={() => openDevice(feeder)} type="button">
                  <ExternalLink aria-hidden="true" size={16} strokeWidth={2} />
                </button>
                <button aria-label={`Запланировать ремонт ${feeder.id}`} onClick={() => openRepair(feeder)} type="button">
                  <Wrench aria-hidden="true" size={16} strokeWidth={2} />
                </button>
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
