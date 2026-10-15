import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ClipboardList,
  History,
  Power,
  PowerOff,
  RefreshCw,
  Wrench,
  X,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { PageContainer } from '../../../shared/ui/page-container'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import type { ServiceRequest } from '../../../entities/service-request/model/service-requests'
import type { RepairTask } from '../../../modules/analytics'

type DeviceDetails = {
  device: {
    createdAt?: string
    id: string
    inventoryNumber: string
    name: string
    status: string
    substationCode: string | null
    substationName: string | null
    type: string
    updatedAt?: string
  }
  telemetry: Record<string, string>
  alarms: Array<{
    description: string
    id: string
    occurredAt: string
    parameterLine?: string | null
    priority: string
    repairId?: string | null
    serviceRequestId?: string | null
    status: string
    title: string
  }>
  requests: ServiceRequest[]
  repairs: RepairTask[]
  events: Array<{
    action: string
    actorLogin: string | null
    createdAt: string
    id: string
    message: string
    objectName: string | null
    severity: string
    status: string
  }>
  schemeSectionId: 'section-1' | 'section-2' | 'section-3' | string
}

const telemetryLabels: Record<string, string> = {
  current: 'Ток',
  efficiency: 'КПД',
  frequency: 'Частота',
  load: 'Нагрузка',
  power: 'Мощность',
  temperature: 'Температура',
  updatedAt: 'Обновлено',
  voltage: 'Напряжение',
}

function getStatusLabel(status: string) {
  if (status === 'online') return 'В работе'
  if (status === 'offline') return 'Отключено'
  if (status === 'warning') return 'Внимание'
  return status || 'Не определено'
}

function formatDateTime(value?: string) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Minsk',
  }).format(new Date(value))
}

function DeviceSchemePreview({ sectionId }: { sectionId: string }) {
  const activeSection = sectionId || 'section-1'

  return (
    <svg className="device-scheme-preview" viewBox="0 0 760 280" role="img" aria-label="Участок мнемосхемы устройства">
      <rect className="device-scheme-preview__band" x="44" y="62" width="672" height="22" rx="6" />
      <g className={activeSection === 'section-1' ? 'is-active' : ''}>
        <rect className="device-scheme-preview__label" x="70" y="18" width="170" height="44" rx="5" />
        <text x="155" y="45">Рабочая шина</text>
        <text className="device-scheme-preview__caption" x="122" y="103">РК1</text>
        <line className="device-scheme-preview__pipe" x1="155" y1="84" x2="155" y2="220" />
        <rect className="device-scheme-preview__node device-scheme-preview__node--ok" x="132" y="102" width="46" height="46" rx="12" />
        <rect className="device-scheme-preview__node device-scheme-preview__node--ok" x="132" y="162" width="46" height="46" rx="12" />
        <polygon className="device-scheme-preview__arrow" points="155,244 130,214 180,214" />
      </g>
      <g className={activeSection === 'section-2' ? 'is-active' : ''}>
        <rect className="device-scheme-preview__label" x="295" y="18" width="170" height="44" rx="5" />
        <text x="380" y="39">Запасная</text>
        <text x="380" y="54">шина</text>
        <text className="device-scheme-preview__caption" x="347" y="103">РК2</text>
        <line className="device-scheme-preview__pipe" x1="380" y1="84" x2="380" y2="220" />
        <rect className="device-scheme-preview__node device-scheme-preview__node--bad" x="357" y="102" width="46" height="46" rx="12" />
        <rect className="device-scheme-preview__node device-scheme-preview__node--bad" x="357" y="162" width="46" height="46" rx="12" />
        <polygon className="device-scheme-preview__arrow" points="380,244 355,214 405,214" />
      </g>
      <g className={activeSection === 'section-3' ? 'is-active' : ''}>
        <rect className="device-scheme-preview__label" x="520" y="18" width="170" height="44" rx="5" />
        <text x="605" y="45">Датчик напряжения №1</text>
        <line className="device-scheme-preview__pipe device-scheme-preview__pipe--green" x1="605" y1="84" x2="605" y2="138" />
        <rect className="device-scheme-preview__pressure" x="550" y="138" width="110" height="44" rx="6" />
        <text className="device-scheme-preview__pressure-text" x="605" y="163">Напряжение 600 В</text>
      </g>
    </svg>
  )
}

function EventJournalModal({ details, onClose }: { details: DeviceDetails; onClose: () => void }) {
  return createPortal(
    <div className="device-journal-overlay" onMouseDown={onClose}>
      <section className="device-journal-modal" onMouseDown={(event) => event.stopPropagation()}>
        <header>
          <div>
            <span>{details.device.inventoryNumber}</span>
            <h2>Журнал событий устройства</h2>
          </div>
          <button aria-label="Закрыть журнал" onClick={onClose} type="button">
            <X size={20} />
          </button>
        </header>
        <div className="device-journal-list">
          {details.events.length > 0 ? details.events.map((event) => (
            <article key={event.id}>
              <strong>{event.action}</strong>
              <p>{event.message}</p>
              <span>{formatDateTime(event.createdAt)} · {event.actorLogin ?? 'Система'} · {event.status}</span>
            </article>
          )) : (
            <div className="device-empty-state">Событий по устройству пока нет.</div>
          )}
        </div>
      </section>
    </div>,
    document.body,
  )
}

export function DeviceDetailsPage() {
  const navigate = useNavigate()
  const { deviceId = '' } = useParams()
  const [details, setDetails] = useState<DeviceDetails | null>(null)
  const [isLoading, setLoading] = useState(true)
  const [isActionPending, setActionPending] = useState(false)
  const [error, setError] = useState('')
  const [isJournalOpen, setJournalOpen] = useState(false)

  const loadDetails = useCallback(() => {
    setLoading(true)
    setError('')

    return apiFetch<DeviceDetails>(`/devices/${encodeURIComponent(deviceId)}`)
      .then(setDetails)
      .catch((requestError) => setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить устройство'))
      .finally(() => setLoading(false))
  }, [deviceId])

  useEffect(() => {
    void loadDetails()
  }, [loadDetails])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'alarms:changed' || event.type === 'repairs:changed' || event.type === 'service-requests:changed' || event.type === 'logs:changed') {
      void loadDetails()
    }
  }), [loadDetails])

  const activeAlarm = details?.alarms.find((alarm) => alarm.status !== 'Закрыта')
  const processSteps = useMemo(() => [
    { isDone: Boolean(activeAlarm), label: 'Авария' },
    { isDone: Boolean(details?.requests.length), label: 'Заявка' },
    { isDone: Boolean(details?.repairs.length), label: 'Ремонт' },
    { isDone: !activeAlarm && Boolean(details?.alarms.length), label: 'Закрытие' },
  ], [activeAlarm, details?.alarms.length, details?.repairs.length, details?.requests.length])

  async function handleDeviceAction(action: 'turn-on' | 'turn-off') {
    if (!details) return

    setActionPending(true)
    setError('')
    try {
      const updatedDevice = await apiFetch<DeviceDetails['device']>(`/devices/${details.device.id}/action`, {
        method: 'POST',
        json: { action },
      })
      setDetails((current) => current ? { ...current, device: updatedDevice } : current)
      await loadDetails()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось выполнить команду')
    } finally {
      setActionPending(false)
    }
  }

  return (
    <PageContainer className="device-details-page">
      <header className="device-details-header">
        <button className="device-details-header__back" onClick={() => navigate(-1)} type="button">
          <ArrowLeft size={18} />
          Назад
        </button>
        <div>
          <span>{details?.device.substationName ?? 'Устройство'}</span>
          <h1>{details?.device.name ?? 'Загрузка устройства'}</h1>
          <p>{details?.device.inventoryNumber ?? deviceId}</p>
        </div>
        {details ? (
          <span className={`device-status-badge device-status-badge--${details.device.status}`}>
            {getStatusLabel(details.device.status)}
          </span>
        ) : null}
      </header>

      {error ? <div className="alarms-page__error">{error}</div> : null}
      {isLoading ? <div className="alarms-page__state">Загрузка устройства...</div> : null}

      {details ? (
        <>
          <section className="device-workflow">
            {processSteps.map((step, index) => (
              <div className={step.isDone ? 'device-workflow__step is-done' : 'device-workflow__step'} key={step.label}>
                <span>{index + 1}</span>
                <strong>{step.label}</strong>
              </div>
            ))}
          </section>

          <div className="device-details-grid">
            <section className="device-panel device-panel--scheme">
              <header>
                <div>
                  <h2>Участок мнемосхемы</h2>
                  <p>Отрисовано в SVG, без растягивания статичной картинки.</p>
                </div>
              </header>
              <DeviceSchemePreview sectionId={details.schemeSectionId} />
            </section>

            <section className="device-panel">
              <header>
                <div>
                  <h2>Управление</h2>
                  <p>Команды фиксируются в журнале событий.</p>
                </div>
              </header>
              <div className="device-command-grid">
                <button disabled={isActionPending || details.device.status === 'online'} onClick={() => handleDeviceAction('turn-on')} type="button">
                  <Power size={20} />
                  Включить
                </button>
                <button disabled={isActionPending || details.device.status === 'offline'} onClick={() => handleDeviceAction('turn-off')} type="button">
                  <PowerOff size={20} />
                  Отключить
                </button>
                <button onClick={() => setJournalOpen(true)} type="button">
                  <History size={20} />
                  Журнал
                </button>
                <button onClick={() => void loadDetails()} type="button">
                  <RefreshCw size={20} />
                  Обновить
                </button>
              </div>
            </section>
          </div>

          <section className="device-telemetry-grid">
            {Object.entries(details.telemetry).map(([key, value]) => (
              <article key={key}>
                <span>{telemetryLabels[key] ?? key}</span>
                <strong>{key === 'updatedAt' ? formatDateTime(value) : value}</strong>
              </article>
            ))}
          </section>

          <div className="device-details-grid device-details-grid--three">
            <section className="device-panel">
              <header>
                <div>
                  <h2>Аварии</h2>
                  <p>{details.alarms.length} связанных событий</p>
                </div>
                <AlertTriangle size={20} />
              </header>
              <div className="device-linked-list">
                {details.alarms.map((alarm) => (
                  <article key={alarm.id}>
                    <strong>{alarm.title}</strong>
                    <span>{alarm.priority} · {alarm.status} · {formatDateTime(alarm.occurredAt)}</span>
                    <p>{alarm.parameterLine ?? alarm.description}</p>
                  </article>
                ))}
                {details.alarms.length === 0 ? <div className="device-empty-state">Аварий по устройству нет.</div> : null}
              </div>
            </section>

            <section className="device-panel">
              <header>
                <div>
                  <h2>Заявки</h2>
                  <p>{details.requests.length} связанных заявок</p>
                </div>
                <ClipboardList size={20} />
              </header>
              <div className="device-linked-list">
                {details.requests.map((request) => (
                  <button key={request.id} onClick={() => navigate(`/requests?requestId=${request.id}`)} type="button">
                    <strong>{request.number}</strong>
                    <span>{request.status} · {request.priority}</span>
                    <p>{request.title}</p>
                  </button>
                ))}
                {details.requests.length === 0 ? <div className="device-empty-state">Заявки ещё не созданы.</div> : null}
              </div>
            </section>

            <section className="device-panel">
              <header>
                <div>
                  <h2>Ремонты</h2>
                  <p>{details.repairs.length} связанных работ</p>
                </div>
                <Wrench size={20} />
              </header>
              <div className="device-linked-list">
                {details.repairs.map((repair) => (
                  <article key={repair.id}>
                    <strong>{repair.repairType} · {repair.status}</strong>
                    <span>{repair.date} · {repair.time}</span>
                    <p>{repair.reason}</p>
                  </article>
                ))}
                {details.repairs.length === 0 ? <div className="device-empty-state">Ремонт не запланирован.</div> : null}
              </div>
            </section>
          </div>

          <section className="device-panel">
            <header>
              <div>
                <h2>Измерительные приборы</h2>
                <p>Текущие параметры, которые нужны диспетчеру перед заявкой и ремонтом.</p>
              </div>
              <Activity size={20} />
            </header>
            <div className="device-meter-table">
              <div><span>Основной прибор</span><strong>{details.device.inventoryNumber}</strong><p>{details.device.type}</p></div>
              <div><span>Подстанция</span><strong>{details.device.substationCode ?? '—'}</strong><p>{details.device.substationName ?? 'Не определена'}</p></div>
              <div><span>Последнее изменение</span><strong>{formatDateTime(details.device.updatedAt)}</strong><p>Данные из карточки устройства</p></div>
              <div><span>Оперативное состояние</span><strong>{getStatusLabel(details.device.status)}</strong><p>{activeAlarm ? 'Есть активная авария' : 'Активных аварий нет'}</p></div>
            </div>
          </section>

          {isJournalOpen ? <EventJournalModal details={details} onClose={() => setJournalOpen(false)} /> : null}
        </>
      ) : null}
    </PageContainer>
  )
}
