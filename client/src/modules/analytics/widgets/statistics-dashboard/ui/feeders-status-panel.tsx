import { useState } from 'react'
import { Pagination } from '../../../../../shared/ui/pagination'
import { displayNumber, isFeeder, useReportTelemetry } from '../model/report-analytics'
import { ExternalLink, ThermometerSun, Wrench } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { feederStatusLabels, type FeederStatus, type AiStatisticsAnalysis } from '../model/statistics-data'

type FeedersStatusPanelProps = {
  analysis?: AiStatisticsAnalysis | null
}

export function FeedersStatusPanel({ analysis }: FeedersStatusPanelProps) {
  const [page, setPage] = useState(1)
  const navigate = useNavigate()
  const { telemetry } = useReportTelemetry(analysis)
  const preparedFeeders = (telemetry?.devices ?? []).filter(isFeeder).map(device => {
    const assessment = telemetry?.deviceAnalyses.find(item => item.inventoryNumber === device.inventoryNumber)
    const status: FeederStatus = assessment?.level === 'critical' || /alarm|fault|авари/i.test(device.deviceStatus) ? 'critical' : assessment?.level === 'high' || assessment?.level === 'medium' || /warning|offline|disabled|предупреж|недоступ/i.test(device.deviceStatus) ? 'warning' : 'normal'
    return { current: device.current, temperature: device.temperature, id: device.deviceName,
      substation: device.substationCode, status }
  })
  const problems = preparedFeeders.filter(feeder => feeder.status !== 'normal')
  const rows = problems.length ? problems : preparedFeeders
  const pageSize = 3
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(page, pages)
  type DisplayFeeder = typeof preparedFeeders[number]
  function openDevice(feeder: DisplayFeeder) {
    const reference = [feeder.substation, feeder.id].filter(Boolean).join('/')
    navigate(`/devices/${encodeURIComponent(reference || feeder.id)}`)
  }

  function openRepair(feeder: DisplayFeeder) {
    const params = new URLSearchParams({
      action: 'create-repair',
      equipment: feeder.id,
      impact: `Возможное временное отключение ${feeder.id} с перераспределением нагрузки.`,
      priority: feeder.status === 'critical' ? 'Критический' : feeder.status === 'warning' ? 'Высокий' : 'Средний',
      reason: `Проверка по статистике: ток ${feeder.current} А, температура ${displayNumber(feeder.temperature, '°C')}.`,
      repairType: 'Осмотр',
      tab: 'repairs',
    })

    if (feeder.substation) {
      params.set('substation', feeder.substation)
    }

    navigate(`/statistics?${params.toString()}`)
  }

  return (
    <section className="statistics-panel statistics-half-panel statistics-feeders-panel">
      <h2>Состояние фидеров</h2>

      <div className="feeders-list">
        {!preparedFeeders.length && <p>Нет отчётных данных по фидерам.</p>}
        {rows.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((feeder) => (
          <div className="feeders-list__row" key={`${feeder.substation}-${feeder.id}`}>
            <div className="feeders-list__name">
              <span className={`feeders-list__dot feeders-list__dot--${feeder.status}`} />
              <span className="feeders-list__title">
                <strong>{feeder.id}</strong>
                <small>{feeder.substation ?? 'ТП не определена'}</small>
              </span>
            </div>

            <div className="feeders-list__meta">
              <span>{displayNumber(feeder.current, ' А')}</span>
              <span className={feeder.status === 'critical' ? 'is-critical' : ''}>
                <ThermometerSun aria-hidden="true" size={16} strokeWidth={2} />
                {displayNumber(feeder.temperature, '°C')}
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
      <Pagination ariaLabel="Страницы списка фидеров" currentPage={currentPage} onPageChange={setPage} pages={pages} totalCount={rows.length} />
    </section>
  )
}
