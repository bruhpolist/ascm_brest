import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, ClipboardList, Filter, Plus, RefreshCw, Wrench, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { defaultWorkspaceSettings, getWorkspaceSettings, type WorkspaceSettings } from '../../../shared/api/profile-settings'
import { Pagination } from '../../../shared/ui/pagination'
import { PageContainer } from '../../../shared/ui/page-container'
import type { SystemEvent } from '../../../widgets/system-events/model/events'
import { AlarmTimelineModal } from '../../../widgets/system-events/ui/alarm-timeline-modal'
import criticalIcon from '../../../assets/figma/warnings/alert-critical.svg'
import infoIcon from '../../../assets/figma/warnings/alert-info.svg'
import warningIcon from '../../../assets/figma/warnings/alert-warning.svg'

type AlarmForm = {
  title: string
  deviceValue: string
  parameterLine: string
  description: string
}

const emptyAlarmForm: AlarmForm = {
  description: '',
  deviceValue: '',
  parameterLine: '',
  title: 'АВАРИЯ ПОДТВЕРЖДЕНА ДИСПЕТЧЕРОМ',
}

type AlarmDisplayRow = {
  acceptedBy?: string
  accent: 'blue' | 'red' | 'yellow'
  description: string
  device: string
  duration: string
  priority: 'Критичная' | 'Высокая' | 'Средняя' | 'Низкая'
  status: 'Активна' | 'Закрыта' | 'Принята'
  time: string
  title: string
}

type AlarmStatusTab = 'all' | 'active' | 'accepted' | 'closed'
type AlarmPriorityFilter = 'all' | AlarmDisplayRow['priority']
type AlarmsResponse = {
  items: SystemEvent[]
  count: number
  pages: number
  summary: {
    active: number
    closedToday: number
    critical: number
    high: number
    medium: number
  }
}

const alarmStatusTabs: Array<{ id: AlarmStatusTab; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'active', label: 'Активные' },
  { id: 'accepted', label: 'Принятые' },
  { id: 'closed', label: 'Закрытые' },
]

const alarmPriorityOptions: Array<{ id: AlarmPriorityFilter; label: string }> = [
  { id: 'all', label: 'Все приоритеты' },
  { id: 'Критичная', label: 'Критичная' },
  { id: 'Высокая', label: 'Высокая' },
  { id: 'Средняя', label: 'Средняя' },
  { id: 'Низкая', label: 'Низкая' },
]
const alarmsPageLimit = 5

function canConfirmAlarm(role?: string) {
  return role === 'Администратор' || role === 'Диспетчер'
}

function canCloseAlarm(role?: string) {
  return role === 'Администратор' || role === 'Диспетчер' || role === 'Инженер'
}

function withAvailableActions(alarm: SystemEvent, role?: string): SystemEvent {
  const actions = ['Перейти к устройству']

  if (!alarm.serviceRequestId && alarm.status !== 'Закрыта' && canConfirmAlarm(role)) {
    actions.push('Создать заявку')
  }

  if (!alarm.repairId && alarm.status !== 'Закрыта' && canCloseAlarm(role)) {
    actions.push('Запланировать ремонт')
  }

  if (alarm.status !== 'Закрыта' && alarm.status !== 'Принята' && canConfirmAlarm(role)) {
    actions.push('Подтвердить')
  }

  if (alarm.status !== 'Закрыта' && canCloseAlarm(role)) {
    actions.push('Закрыть')
  }

  return { ...alarm, actions }
}

function getDisplayActions(display: AlarmDisplayRow, alarm: SystemEvent, role?: string) {
  const actions = ['К устройству']

  if (display.status === 'Закрыта') {
    return actions
  }

  if (display.status === 'Активна' && canConfirmAlarm(role)) {
    actions.unshift('Принять')
  }

  if (!alarm.serviceRequestId && canConfirmAlarm(role)) {
    actions.push('Заявка')
  }

  if (!alarm.repairId && canCloseAlarm(role)) {
    actions.push('Ремонт')
  }

  if (canCloseAlarm(role)) {
    actions.push(display.status === 'Принята' ? 'Закрыть аварию' : 'Закрыть')
  }

  return actions
}

function mapDisplayAction(action: string) {
  if (action === 'Принять') return 'Подтвердить'
  if (action === 'К устройству') return 'Перейти к устройству'
  if (action === 'Заявка') return 'Создать заявку'
  if (action === 'Ремонт') return 'Запланировать ремонт'
  return 'Закрыть'
}

function getAlarmProcessSteps(alarm: SystemEvent) {
  return [
    { done: true, label: 'Авария' },
    { done: Boolean(alarm.serviceRequestId), label: 'Заявка' },
    { done: Boolean(alarm.repairId), label: 'Ремонт' },
    { done: alarm.status === 'Закрыта', label: 'Закрытие' },
  ]
}

function getAlarmStatusTab(status: AlarmDisplayRow['status']): Exclude<AlarmStatusTab, 'all'> {
  if (status === 'Закрыта') return 'closed'
  if (status === 'Принята') return 'accepted'
  return 'active'
}

function getAlarmDuration(alarm: SystemEvent) {
  const startedAt = alarm.occurredAt ? new Date(alarm.occurredAt).getTime() : Number.NaN
  const endedAt = alarm.status === 'Закрыта' && alarm.lastActionAt ? new Date(alarm.lastActionAt).getTime() : Date.now()

  if (!Number.isFinite(startedAt) || endedAt <= startedAt) {
    return '—'
  }

  const totalMinutes = Math.floor((endedAt - startedAt) / 60000)
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60

  if (days > 0) {
    return `${days}д ${hours}ч`
  }

  if (hours > 0) {
    return `${hours}ч ${minutes}мин`
  }

  return `${minutes}мин`
}

function toAlarmDisplayRow(alarm: SystemEvent): AlarmDisplayRow {
  const accent = alarm.accent === 'red' || alarm.accent === 'yellow' ? alarm.accent : 'blue'

  return {
    acceptedBy: alarm.userLine,
    accent,
    description: alarm.description,
    device: alarm.deviceValue ?? '—',
    duration: getAlarmDuration(alarm),
    priority: alarm.priority ?? (accent === 'red' ? 'Критичная' : accent === 'yellow' ? 'Высокая' : 'Средняя'),
    status: alarm.status,
    time: alarm.time,
    title: alarm.title,
  }
}

function AlarmMonitoringCard({
  animationIndex,
  display,
  event,
  isActionPending,
  onAction,
  onOpenTimeline,
  role,
  showTimelineExpanded,
}: {
  animationIndex: number
  display: AlarmDisplayRow
  event: SystemEvent
  isActionPending: boolean
  onAction: (event: SystemEvent, action: string) => void
  onOpenTimeline: (event: SystemEvent) => void
  role?: string
  showTimelineExpanded: boolean
}) {
  const icon = display.accent === 'red' ? criticalIcon : display.accent === 'yellow' ? warningIcon : infoIcon
  const actions = getDisplayActions(display, event, role)
  const processSteps = getAlarmProcessSteps(event)

  return (
    <article className={`alarm-monitoring-card alarm-monitoring-card--${display.accent}`} style={{ animationDelay: `${Math.min(animationIndex * 35, 210)}ms` }}>
      <span className={`alarm-monitoring-card__icon alarm-monitoring-card__icon--${display.accent}`}>
        <img alt="" src={icon} />
      </span>

      <div className="alarm-monitoring-card__content">
        <div className="alarm-monitoring-card__meta">
          <strong>{display.device}</strong>
          <span>{display.time}</span>
          <span className={`alarm-monitoring-card__pill alarm-monitoring-card__pill--${display.accent}`}>
            {display.priority}
          </span>
          <span className={`alarm-monitoring-card__pill alarm-monitoring-card__pill--status-${display.status === 'Закрыта' ? 'closed' : display.status === 'Принята' ? 'accepted' : 'active'}`}>
            {display.status}
          </span>
          <span className="alarm-monitoring-card__duration">{display.duration}</span>
        </div>

        <h3>{display.title}</h3>
        <p>{display.description}</p>
        {display.acceptedBy ? <p className="alarm-monitoring-card__accepted">{display.acceptedBy}</p> : null}
        <div className="alarm-process-strip" aria-label="Процесс обработки аварии">
          {processSteps.map((step, index) => (
            <span className={step.done ? 'is-done' : ''} key={step.label}>
              <b>{index + 1}</b>
              {step.label}
            </span>
          ))}
        </div>

        {(actions.length > 0 || event.timeline?.length) ? (
          <div className="alarm-monitoring-card__actions">
            {actions.map((action) => (
              <button
                className={`alarm-monitoring-card__button alarm-monitoring-card__button--${action === 'Принять' || action === 'Заявка' ? 'primary' : action.includes('Закрыть') ? 'danger' : 'secondary'}`}
                disabled={isActionPending}
                key={action}
                onClick={() => onAction(event, mapDisplayAction(action))}
                type="button"
              >
                {action === 'Заявка' ? <ClipboardList aria-hidden="true" size={15} /> : null}
                {action === 'Ремонт' ? <Wrench aria-hidden="true" size={15} /> : null}
                {action}
              </button>
            ))}
            {event.timeline?.length ? (
              <button
                className="alarm-monitoring-card__button alarm-monitoring-card__button--secondary"
                onClick={() => onOpenTimeline(event)}
                type="button"
              >
                История
              </button>
            ) : null}
          </div>
        ) : null}

        {showTimelineExpanded && event.timeline?.length ? (
          <div className="mt-4 grid gap-2 border-t border-[#e5e7eb] pt-3">
            {event.timeline.map((item) => (
              <div className="grid gap-1 rounded-md bg-[#f9fafb] px-3 py-2 text-[12px] text-[#374151]" key={item.id}>
                <strong className="text-[#111827]">{item.title}</strong>
                <span>{item.date} {item.time} • {item.actor}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  )
}

function AddAlarmModal({
  error,
  form,
  isSaving,
  onChange,
  onClose,
  onSubmit,
}: {
  error: string
  form: AlarmForm
  isSaving: boolean
  onChange: (field: keyof AlarmForm, value: string) => void
  onClose: () => void
  onSubmit: () => void
}) {
  return createPortal(
    <div className="alarm-form-overlay" onMouseDown={onClose}>
      <section className="alarm-form-modal" onMouseDown={(event) => event.stopPropagation()}>
        <header className="alarm-form-modal__header">
          <div>
            <h2>Добавить аварию</h2>
            <p>Авария будет создана вручную и сразу взята в работу текущим пользователем.</p>
          </div>
          <button aria-label="Закрыть форму" onClick={onClose} type="button">
            <X aria-hidden="true" size={22} strokeWidth={2} />
          </button>
        </header>

        <div className="alarm-form-modal__body">
          <label>
            <span>Заголовок</span>
            <input
              onChange={(event) => onChange('title', event.target.value)}
              placeholder="АВАРИЯ ПОДТВЕРЖДЕНА ДИСПЕТЧЕРОМ"
              value={form.title}
            />
          </label>
          <label>
            <span>Устройство</span>
            <input
              onChange={(event) => onChange('deviceValue', event.target.value)}
              placeholder="ТП №5"
              value={form.deviceValue}
            />
          </label>
          <label>
            <span>Параметр и порог</span>
            <input
              onChange={(event) => onChange('parameterLine', event.target.value)}
              placeholder="Параметр: Температура трансформатора 95°C (порог: 85°C)"
              value={form.parameterLine}
            />
          </label>
          <label>
            <span>Описание</span>
            <textarea
              onChange={(event) => onChange('description', event.target.value)}
              placeholder="Превышение температурного порога"
              rows={4}
              value={form.description}
            />
          </label>

          {error ? <div className="alarm-form-modal__error">{error}</div> : null}
        </div>

        <footer className="alarm-form-modal__footer">
          <button className="alarm-form-modal__button" onClick={onClose} type="button">
            Отмена
          </button>
          <button
            className="alarm-form-modal__button alarm-form-modal__button--primary"
            disabled={isSaving}
            onClick={onSubmit}
            type="button"
          >
            Добавить и взять в работу
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  )
}

export function AlarmsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [alarms, setAlarms] = useState<SystemEvent[]>([])
  const [error, setError] = useState('')
  const [isLoading, setLoading] = useState(true)
  const [isAddModalOpen, setAddModalOpen] = useState(false)
  const [isSavingAlarm, setSavingAlarm] = useState(false)
  const [alarmForm, setAlarmForm] = useState<AlarmForm>(emptyAlarmForm)
  const [alarmFormError, setAlarmFormError] = useState('')
  const [pendingAlarmId, setPendingAlarmId] = useState('')
  const [timelineEvent, setTimelineEvent] = useState<SystemEvent | null>(null)
  const [activeStatusTab, setActiveStatusTab] = useState<AlarmStatusTab>('all')
  const [priorityFilter, setPriorityFilter] = useState<AlarmPriorityFilter>('all')
  const [isPriorityFilterOpen, setPriorityFilterOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pagination, setPagination] = useState({ count: 0, pages: 1 })
  const [settings, setSettings] = useState<WorkspaceSettings>(defaultWorkspaceSettings)
  const soundedCriticalAlarmIdsRef = useRef<Set<string>>(new Set())
  const [summary, setSummary] = useState({
    active: 0,
    closedToday: 0,
    critical: 0,
    high: 0,
    medium: 0,
  })

  const loadAlarms = useCallback((requestedPage = currentPage) => {
    setLoading(true)
    setError('')

    const params = new URLSearchParams({
      limit: String(alarmsPageLimit),
      page: String(requestedPage),
    })

    if (activeStatusTab !== 'all') {
      params.set('status', activeStatusTab)
    }

    if (priorityFilter !== 'all') {
      params.set('priority', priorityFilter)
    }

    return apiFetch<AlarmsResponse>(`/alarms?${params.toString()}`)
      .then((response) => {
        setAlarms(response.items)
        setPagination({ count: response.count, pages: response.pages })
        setSummary(response.summary)
        if (requestedPage > response.pages) {
          setCurrentPage(response.pages)
        }
      })
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить аварии')
      })
      .finally(() => setLoading(false))
  }, [activeStatusTab, currentPage, priorityFilter])

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      loadAlarms()
      void getWorkspaceSettings().then(setSettings).catch(() => undefined)
    }, 0)

    return () => window.clearTimeout(timerId)
  }, [loadAlarms])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'alarms:changed') {
      if (settings.alarmsAutoRefresh) {
        loadAlarms()
      }
    }
  }), [loadAlarms, settings.alarmsAutoRefresh])

  useEffect(() => {
    if (!settings.alarmsAutoRefresh) return undefined
    const intervalId = window.setInterval(() => {
      void loadAlarms()
    }, 30000)

    return () => window.clearInterval(intervalId)
  }, [loadAlarms, settings.alarmsAutoRefresh])

  useEffect(() => {
    if (!settings.alarmsCriticalSound) return
    const newCriticalAlarm = alarms.find((alarm) => {
      const display = toAlarmDisplayRow(alarm)
      return display.priority === 'Критичная' && display.status !== 'Закрыта' && !soundedCriticalAlarmIdsRef.current.has(alarm.id)
    })

    alarms.forEach((alarm) => {
      const display = toAlarmDisplayRow(alarm)
      if (display.priority === 'Критичная' && display.status !== 'Закрыта') {
        soundedCriticalAlarmIdsRef.current.add(alarm.id)
      }
    })

    if (!newCriticalAlarm) return

    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return

    const context = new AudioContextClass()
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.frequency.value = 740
    gain.gain.value = 0.04
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.12)
    oscillator.addEventListener('ended', () => void context.close())
  }, [alarms, settings.alarmsCriticalSound])

  const preparedAlarms = useMemo(
    () => alarms.map((alarm) => withAvailableActions(alarm, user?.position)),
    [alarms, user?.position],
  )

  const displayAlarms = useMemo(
    () => preparedAlarms.map((alarm) => ({
      alarm,
      display: toAlarmDisplayRow(alarm),
    })),
    [preparedAlarms],
  )

  const filteredAlarms = useMemo(
    () => displayAlarms.filter(({ display }) => {
      const matchesStatus = activeStatusTab === 'all' || getAlarmStatusTab(display.status) === activeStatusTab
      const matchesPriority = priorityFilter === 'all' || display.priority === priorityFilter

      return matchesStatus && matchesPriority
    }).sort((left, right) => {
      if (settings.alarmsDefaultSort === 'time') {
        return new Date(right.alarm.occurredAt ?? 0).getTime() - new Date(left.alarm.occurredAt ?? 0).getTime()
      }

      if (settings.alarmsDefaultSort === 'status') {
        const statusOrder = { Активна: 0, Принята: 1, Закрыта: 2 }
        return statusOrder[left.display.status] - statusOrder[right.display.status]
      }

      const priorityOrder = { Критичная: 0, Высокая: 1, Средняя: 2, Низкая: 3 }
      return priorityOrder[left.display.priority] - priorityOrder[right.display.priority]
    }),
    [activeStatusTab, displayAlarms, priorityFilter, settings.alarmsDefaultSort],
  )

  const selectedPriorityLabel = alarmPriorityOptions.find((option) => option.id === priorityFilter)?.label ?? 'Все приоритеты'
  async function handleAction(alarm: SystemEvent, action: string) {
    if (action === 'Перейти к устройству') {
      const deviceTarget = alarm.deviceId ?? alarm.deviceValue
      if (!deviceTarget) {
        setError('У аварии не указано устройство')
        return
      }
      navigate(`/devices/${encodeURIComponent(deviceTarget)}`)
      return
    }

    if (action === 'Создать заявку') {
      setPendingAlarmId(alarm.id)
      setError('')
      try {
        const request = await apiFetch<{ id: string }>(`/alarms/${alarm.id}/service-request`, { method: 'POST' })
        await loadAlarms()
        navigate(`/requests?requestId=${request.id}`)
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'Не удалось создать заявку из аварии')
      } finally {
        setPendingAlarmId('')
      }
      return
    }

    if (action === 'Запланировать ремонт') {
      setPendingAlarmId(alarm.id)
      setError('')
      try {
        const request = alarm.serviceRequestId
          ? { id: alarm.serviceRequestId }
          : await apiFetch<{ id: string }>(`/alarms/${alarm.id}/service-request`, { method: 'POST' })
        const tomorrow = new Date()
        tomorrow.setDate(tomorrow.getDate() + 1)
        const date = tomorrow.toISOString().slice(0, 10)
        const repair = await apiFetch<{ id: string }>('/repairs', {
          method: 'POST',
          json: {
            alarmId: alarm.id,
            deviceId: alarm.deviceId ?? null,
            equipment: alarm.deviceValue ?? alarm.title,
            impact: 'Отключение локального участка на время работ',
            priority: alarm.priority === 'Критичная' ? 'Критический' : alarm.priority === 'Высокая' ? 'Высокий' : 'Средний',
            reason: alarm.parameterLine ?? alarm.description,
            repairType: 'Аварийный',
            serviceRequestId: request.id,
            status: 'planned',
            substation: alarm.deviceValue ?? 'Объект мониторинга',
            date,
            time: '02:00-06:00',
          },
        })
        await loadAlarms()
        navigate(`/statistics?tab=repairs&repairId=${repair.id}`)
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'Не удалось запланировать ремонт')
      } finally {
        setPendingAlarmId('')
      }
      return
    }

    if (action === 'Закрыть') {
      const display = toAlarmDisplayRow(alarm)
      const needsConfirmation = settings.alarmsCloseConfirmation === 'always' || display.priority === 'Критичная'
      if (needsConfirmation && !window.confirm(`Закрыть аварию "${alarm.title}"?`)) {
        return
      }
    }

    const endpoint = action === 'Подтвердить' ? `/alarms/${alarm.id}/confirm` : `/alarms/${alarm.id}/close`

    setPendingAlarmId(alarm.id)
    setError('')

    try {
      await apiFetch(endpoint, { method: 'POST' })
      await loadAlarms()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось изменить аварию')
    } finally {
      setPendingAlarmId('')
    }
  }

  async function handleCreateAlarm() {
    setSavingAlarm(true)
    setAlarmFormError('')

    try {
      await apiFetch('/alarms', {
        method: 'POST',
        json: alarmForm,
      })
      setAlarmForm(emptyAlarmForm)
      setAddModalOpen(false)
      setCurrentPage(1)
      await loadAlarms(1)
    } catch (requestError) {
      setAlarmFormError(requestError instanceof Error ? requestError.message : 'Не удалось добавить аварию')
    } finally {
      setSavingAlarm(false)
    }
  }

  return (
    <PageContainer className="alarms-page">
      <header className="alarms-page__heading">
        <div>
          <h1>Мониторинг аварий</h1>
          <p>Активные аварийные сообщения и оповещения</p>
        </div>

        <div className="alarms-page__actions">
          {canConfirmAlarm(user?.position) ? (
            <button className="alarms-page__refresh alarms-page__refresh--primary" onClick={() => setAddModalOpen(true)} type="button">
              <Plus aria-hidden="true" size={18} strokeWidth={2} />
              Добавить аварию
            </button>
          ) : null}
          <button className="alarms-page__refresh alarms-page__refresh--dark" onClick={() => loadAlarms()} type="button">
            <RefreshCw aria-hidden="true" size={18} strokeWidth={2} />
            Обновить данные
          </button>
        </div>
      </header>

      <section className="alarms-summary" aria-label="Сводка аварий">
        <article className="alarms-summary__card alarms-summary__card--critical">
          <span>Критичных</span>
          <strong>{summary.critical}</strong>
        </article>
        <article className="alarms-summary__card alarms-summary__card--high">
          <span>Высоких</span>
          <strong>{summary.high}</strong>
        </article>
        <article className="alarms-summary__card alarms-summary__card--medium">
          <span>Средних</span>
          <strong>{summary.medium}</strong>
        </article>
        <article className="alarms-summary__card alarms-summary__card--active">
          <span>Всего активных</span>
          <strong>{summary.active}</strong>
        </article>
        <article className="alarms-summary__card alarms-summary__card--closed">
          <span>Закрыто сегодня</span>
          <strong>{summary.closedToday}</strong>
        </article>
        <article className="alarms-summary__card alarms-summary__card--time">
          <span>Среднее время</span>
          <strong>12 м</strong>
        </article>
      </section>

      {error ? <div className="alarms-page__error">{error}</div> : null}
      {isLoading ? <div className="alarms-page__state">Загрузка аварий...</div> : null}

      <div className="alarms-page__filters">
        <div className="alarms-status-tabs" role="tablist" aria-label="Статус аварий">
          {alarmStatusTabs.map((tab) => (
            <button
              aria-selected={activeStatusTab === tab.id}
              className={activeStatusTab === tab.id ? 'alarms-status-tabs__button alarms-status-tabs__button--active' : 'alarms-status-tabs__button'}
              key={tab.id}
              onClick={() => {
                setActiveStatusTab(tab.id)
                setCurrentPage(1)
              }}
              role="tab"
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="alarms-priority-filter">
          <button
            aria-expanded={isPriorityFilterOpen}
            className="alarms-priority-filter__button"
            onClick={() => setPriorityFilterOpen((isOpen) => !isOpen)}
            type="button"
          >
            <Filter aria-hidden="true" size={16} strokeWidth={2} />
            <span>{selectedPriorityLabel}</span>
            <ChevronDown aria-hidden="true" size={16} strokeWidth={2} />
          </button>

          {isPriorityFilterOpen ? (
            <div className="alarms-priority-filter__menu" role="listbox">
              {alarmPriorityOptions.map((option) => (
                <button
                  aria-selected={priorityFilter === option.id}
                  className={priorityFilter === option.id ? 'alarms-priority-filter__option alarms-priority-filter__option--active' : 'alarms-priority-filter__option'}
                  key={option.id}
                  onClick={() => {
                    setPriorityFilter(option.id)
                    setCurrentPage(1)
                    setPriorityFilterOpen(false)
                  }}
                  role="option"
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="system-events__list" key={`${activeStatusTab}-${priorityFilter}`}>
        {filteredAlarms.map(({ alarm, display }, index) => (
          <AlarmMonitoringCard
            animationIndex={index}
            display={display}
            event={alarm}
            isActionPending={pendingAlarmId === alarm.id}
            key={alarm.id}
            onAction={handleAction}
            onOpenTimeline={setTimelineEvent}
            role={user?.position}
            showTimelineExpanded={settings.alarmsExpandTimeline}
          />
        ))}
      </div>

      {!isLoading && preparedAlarms.length === 0 ? (
        <div className="alarms-page__state">Аварий пока нет</div>
      ) : null}

      {!isLoading && preparedAlarms.length > 0 && filteredAlarms.length === 0 ? (
        <div className="alarms-page__state">Нет аварий по выбранным фильтрам</div>
      ) : null}

      <Pagination
        ariaLabel="Пагинация аварий"
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        pages={pagination.pages}
        totalCount={pagination.count}
      />

      {timelineEvent ? (
        <AlarmTimelineModal event={timelineEvent} onClose={() => setTimelineEvent(null)} />
      ) : null}

      {isAddModalOpen ? (
        <AddAlarmModal
          error={alarmFormError}
          form={alarmForm}
          isSaving={isSavingAlarm}
          onChange={(field, value) => setAlarmForm((current) => ({ ...current, [field]: value }))}
          onClose={() => setAddModalOpen(false)}
          onSubmit={handleCreateAlarm}
        />
      ) : null}
    </PageContainer>
  )
}
