import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Filter, Plus, RefreshCw, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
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

const alarmDisplayRows: AlarmDisplayRow[] = [
  {
    accent: 'red',
    description: 'Давление 0.15 МПа, порог: 0.2 МПа. Риск выхода трансформатора из строя.',
    device: 'ПС-08',
    duration: '2ч 5мин',
    priority: 'Критичная',
    status: 'Активна',
    time: '12:00:00',
    title: 'Низкое давление масла в трансформаторе',
  },
  {
    accent: 'red',
    description: 'Температура 90°C, допустимый порог: 87°C.',
    device: 'ПС-05',
    duration: '6ч 15мин',
    priority: 'Критичная',
    status: 'Активна',
    time: '07:50:00',
    title: 'Превышение температуры трансформатора',
  },
  {
    acceptedBy: 'Принял: Иванов А.П.',
    accent: 'yellow',
    description: 'Устройство не отвечает в течение 30 секунд.',
    device: 'ПС-09',
    duration: '3ч 5мин',
    priority: 'Высокая',
    status: 'Принята',
    time: '09:00:00',
    title: 'Таймаут соединения с устройством',
  },
  {
    accent: 'yellow',
    description: 'Напряжение 9.8 кВ при норме 10.0–10.5 кВ. Отклонение -2%.',
    device: 'ПС-11',
    duration: '5ч 35мин',
    priority: 'Высокая',
    status: 'Активна',
    time: '06:30:00',
    title: 'Нестабильное напряжение питания',
  },
  {
    acceptedBy: 'Принял: Козлов Д.И.',
    accent: 'blue',
    description: 'Нагрузка достигла 91% от номинальной мощности.',
    device: 'ПС-03',
    duration: '1ч 50мин',
    priority: 'Средняя',
    status: 'Принята',
    time: '10:15:00',
    title: 'Перегрузка распределительной шины',
  },
  {
    accent: 'blue',
    description: 'Связь с устройством восстановлена после 45-минутного перерыва.',
    device: 'ПС-07',
    duration: '—',
    priority: 'Средняя',
    status: 'Закрыта',
    time: '06:45:00',
    title: 'Восстановление связи после сбоя',
  },
  {
    acceptedBy: 'Принял: Козлов Д.И.',
    accent: 'blue',
    description: 'Плановое техническое обслуживание.',
    device: 'ПС-12',
    duration: '8 дней',
    priority: 'Низкая',
    status: 'Принята',
    time: '19.02 10:00',
    title: 'Устройство отключено от мониторинга',
  },
]

function canConfirmAlarm(role?: string) {
  return role === 'Администратор' || role === 'Диспетчер'
}

function canCloseAlarm(role?: string) {
  return role === 'Администратор' || role === 'Диспетчер' || role === 'Инженер'
}

function withAvailableActions(alarm: SystemEvent, role?: string): SystemEvent {
  const actions = ['Перейти к устройству']

  if (alarm.status !== 'Закрыта' && alarm.status !== 'Подтверждена' && canConfirmAlarm(role)) {
    actions.push('Подтвердить')
  }

  if (alarm.status !== 'Закрыта' && canCloseAlarm(role)) {
    actions.push('Закрыть')
  }

  return { ...alarm, actions }
}

function getDisplayActions(display: AlarmDisplayRow, role?: string) {
  if (display.status === 'Закрыта') {
    return []
  }

  const actions = ['К устройству']

  if (display.status === 'Активна' && canConfirmAlarm(role)) {
    actions.unshift('Принять')
  }

  if (canCloseAlarm(role)) {
    actions.push(display.status === 'Принята' ? 'Закрыть аварию' : 'Закрыть')
  }

  return actions
}

function mapDisplayAction(action: string) {
  if (action === 'Принять') return 'Подтвердить'
  if (action === 'К устройству') return 'Перейти к устройству'
  return 'Закрыть'
}

function getAlarmStatusTab(status: AlarmDisplayRow['status']): Exclude<AlarmStatusTab, 'all'> {
  if (status === 'Закрыта') return 'closed'
  if (status === 'Принята') return 'accepted'
  return 'active'
}

function getPaginationItems(currentPage: number, pages: number) {
  if (pages <= 6) {
    return Array.from({ length: pages }, (_, index) => index + 1)
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis' as const, pages]
  }

  if (currentPage >= pages - 3) {
    return [1, 'ellipsis' as const, pages - 4, pages - 3, pages - 2, pages - 1, pages]
  }

  return [1, 'ellipsis' as const, currentPage - 1, currentPage, currentPage + 1, 'ellipsis' as const, pages]
}

function AlarmMonitoringCard({
  animationIndex,
  display,
  event,
  isActionPending,
  onAction,
  onOpenTimeline,
  role,
}: {
  animationIndex: number
  display: AlarmDisplayRow
  event: SystemEvent
  isActionPending: boolean
  onAction: (event: SystemEvent, action: string) => void
  onOpenTimeline: (event: SystemEvent) => void
  role?: string
}) {
  const icon = display.accent === 'red' ? criticalIcon : display.accent === 'yellow' ? warningIcon : infoIcon
  const actions = getDisplayActions(display, role)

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

        {(actions.length > 0 || event.timeline?.length) ? (
          <div className="alarm-monitoring-card__actions">
            {actions.map((action) => (
              <button
                className={`alarm-monitoring-card__button alarm-monitoring-card__button--${action === 'Принять' ? 'primary' : action.includes('Закрыть') ? 'danger' : 'secondary'}`}
                disabled={isActionPending}
                key={action}
                onClick={() => onAction(event, mapDisplayAction(action))}
                type="button"
              >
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
              placeholder="ПС-05"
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

  const loadAlarms = useCallback(() => {
    setLoading(true)
    setError('')

    const params = new URLSearchParams({
      limit: String(alarmsPageLimit),
      page: String(currentPage),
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
        if (currentPage > response.pages) {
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
    }, 0)

    return () => window.clearTimeout(timerId)
  }, [loadAlarms])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'alarms:changed') {
      loadAlarms()
    }
  }), [loadAlarms])

  const preparedAlarms = useMemo(
    () => alarms.map((alarm) => withAvailableActions(alarm, user?.position)),
    [alarms, user?.position],
  )

  const displayAlarms = useMemo(
    () => preparedAlarms.map((alarm, index) => ({
      alarm,
      display: alarmDisplayRows[index] ?? {
        accent: alarm.accent === 'green' ? 'blue' : alarm.accent,
        description: alarm.description,
        device: alarm.deviceValue ?? '—',
        duration: '—',
        priority: alarm.priority ?? (alarm.accent === 'red' ? 'Критичная' : alarm.accent === 'yellow' ? 'Высокая' : 'Средняя'),
        status: alarm.status === 'Подтверждена' ? 'Принята' : alarm.status,
        time: alarm.lastActionTime ?? alarm.time,
        title: alarm.title,
      } satisfies AlarmDisplayRow,
    })),
    [preparedAlarms],
  )

  const filteredAlarms = useMemo(
    () => displayAlarms.filter(({ display }) => {
      const matchesStatus = activeStatusTab === 'all' || getAlarmStatusTab(display.status) === activeStatusTab
      const matchesPriority = priorityFilter === 'all' || display.priority === priorityFilter

      return matchesStatus && matchesPriority
    }),
    [activeStatusTab, displayAlarms, priorityFilter],
  )

  const selectedPriorityLabel = alarmPriorityOptions.find((option) => option.id === priorityFilter)?.label ?? 'Все приоритеты'
  const paginationItems = useMemo(() => getPaginationItems(currentPage, pagination.pages), [currentPage, pagination.pages])

  const summary = {
    active: 3,
    closedToday: 7,
    critical: 2,
    high: 2,
    medium: 1,
  }

  async function handleAction(alarm: SystemEvent, action: string) {
    if (action === 'Перейти к устройству') {
      return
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
      await loadAlarms()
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
          />
        ))}
      </div>

      {!isLoading && preparedAlarms.length === 0 ? (
        <div className="alarms-page__state">Аварий пока нет</div>
      ) : null}

      {!isLoading && preparedAlarms.length > 0 && filteredAlarms.length === 0 ? (
        <div className="alarms-page__state">Нет аварий по выбранным фильтрам</div>
      ) : null}

      {!isLoading && pagination.count > 0 ? (
        <nav className="alarms-pagination" aria-label="Пагинация аварий">
          <button
            aria-label="Предыдущая страница"
            className="alarms-pagination__arrow"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            type="button"
          >
            <ChevronLeft aria-hidden="true" size={16} strokeWidth={2} />
          </button>

          <div className="alarms-pagination__pages">
            {paginationItems.map((item, index) => (
              item === 'ellipsis' ? (
                <span className="alarms-pagination__ellipsis" key={`ellipsis-${index}`}>...</span>
              ) : (
                <button
                  aria-current={currentPage === item ? 'page' : undefined}
                  className={currentPage === item ? 'alarms-pagination__page alarms-pagination__page--active' : 'alarms-pagination__page'}
                  key={item}
                  onClick={() => setCurrentPage(item)}
                  type="button"
                >
                  {item}
                </button>
              )
            ))}
          </div>

          <button
            aria-label="Следующая страница"
            className="alarms-pagination__arrow"
            disabled={currentPage === pagination.pages}
            onClick={() => setCurrentPage((page) => Math.min(pagination.pages, page + 1))}
            type="button"
          >
            <ChevronRight aria-hidden="true" size={16} strokeWidth={2} />
          </button>
        </nav>
      ) : null}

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
