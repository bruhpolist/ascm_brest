import { FloatingMenu } from '../../../shared/ui/floating-menu'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, Filter, Plus, RefreshCw, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import {
  defaultWorkspaceSettings,
  getWorkspaceSettings,
  type WorkspaceSettings,
} from '../../../shared/api/profile-settings'
import { Pagination } from '../../../shared/ui/pagination'
import { PageContainer } from '../../../shared/ui/page-container'
import type { SystemEvent } from '../../../widgets/system-events/model/events'
import { AlarmCaseDialog } from './alarm-case-dialog'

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

const alarmPriorityOptions: Array<{ id: AlarmPriorityFilter; label: string }> =
  [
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

function getAlarmStatusTab(
  status: AlarmDisplayRow['status'],
): Exclude<AlarmStatusTab, 'all'> {
  if (status === 'Закрыта') return 'closed'
  if (status === 'Принята') return 'accepted'
  return 'active'
}

function getAlarmDuration(alarm: SystemEvent) {
  const startedAt = alarm.occurredAt
    ? new Date(alarm.occurredAt).getTime()
    : Number.NaN
  const endedAt =
    alarm.status === 'Закрыта' && alarm.lastActionAt
      ? new Date(alarm.lastActionAt).getTime()
      : Date.now()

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
  const accent =
    alarm.accent === 'red' || alarm.accent === 'yellow' ? alarm.accent : 'blue'

  return {
    acceptedBy: alarm.userLine,
    accent,
    description: alarm.description,
    device: alarm.deviceValue ?? '—',
    duration: getAlarmDuration(alarm),
    priority:
      alarm.priority ??
      (accent === 'red'
        ? 'Критичная'
        : accent === 'yellow'
          ? 'Высокая'
          : 'Средняя'),
    status: alarm.status,
    time: alarm.time,
    title: alarm.title,
  }
}

function AlarmMonitoringCard({
  display,
  event,
  onOpen,
}: {
  display: AlarmDisplayRow
  event: SystemEvent
  onOpen: (id: string) => void
}) {
  return (
    <article
      className={
        display.status === 'Закрыта'
          ? 'ac-list-item ac-list-item-closed'
          : 'ac-list-item'
      }
    >
      <div className="ac-list-meta">
        <span
          className={
            display.priority === 'Критичная'
              ? 'ac-priority ac-priority-critical'
              : 'ac-priority'
          }
        >
          {display.priority}
        </span>
        <span>
          {display.status === 'Закрыта'
            ? 'Обработка завершена'
            : display.status === 'Принята'
              ? 'В обработке'
              : 'Новое сообщение'}
        </span>
        <time>
          {event.date} · {display.time}
        </time>
      </div>
      <div className="ac-list-content">
        <div>
          <h2>{display.title}</h2>
          <strong>{display.device}</strong>
          <p>{event.parameterLine || display.description}</p>
        </div>
        <button
          type="button"
          className="ac-button ac-button-primary"
          onClick={() => onOpen(event.id)}
        >
          {display.status === 'Закрыта'
            ? 'Посмотреть результат'
            : 'Разобрать сообщение'}
        </button>
      </div>
      <p className="ac-muted">
        {display.status === 'Закрыта'
          ? 'Результат и действия сохранены в истории.'
          : 'Принятие, проверка, осмотр и решение о ремонте — внутри сообщения.'}
      </p>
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
      <section
        className="alarm-form-modal"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="alarm-form-modal__header">
          <div>
            <h2>Добавить аварию</h2>
            <p>
              Авария будет создана вручную и сразу взята в работу текущим
              пользователем.
            </p>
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
              onChange={(event) =>
                onChange('parameterLine', event.target.value)
              }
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

          {error ? (
            <div className="alarm-form-modal__error">{error}</div>
          ) : null}
        </div>

        <footer className="alarm-form-modal__footer">
          <button
            className="alarm-form-modal__button"
            onClick={onClose}
            type="button"
          >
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
  const priorityMenuRef = useRef<HTMLDivElement>(null)
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedAlarmId = searchParams.get('alarmId')
  const openCase = (id: string) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('alarmId', id)
      return next
    })
  const closeCase = () =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('alarmId')
      return next
    })
  const [alarms, setAlarms] = useState<SystemEvent[]>([])
  const [error, setError] = useState('')
  const [isLoading, setLoading] = useState(true)
  const [isAddModalOpen, setAddModalOpen] = useState(false)
  const [isSavingAlarm, setSavingAlarm] = useState(false)
  const [alarmForm, setAlarmForm] = useState<AlarmForm>(emptyAlarmForm)
  const [alarmFormError, setAlarmFormError] = useState('')
  const [activeStatusTab, setActiveStatusTab] = useState<AlarmStatusTab>('all')
  const [priorityFilter, setPriorityFilter] =
    useState<AlarmPriorityFilter>('all')
  const [isPriorityFilterOpen, setPriorityFilterOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pagination, setPagination] = useState({ count: 0, pages: 1 })
  const [settings, setSettings] = useState<WorkspaceSettings>(
    defaultWorkspaceSettings,
  )
  const soundedCriticalAlarmIdsRef = useRef<Set<string>>(new Set())
  const [summary, setSummary] = useState({
    active: 0,
    closedToday: 0,
    critical: 0,
    high: 0,
    medium: 0,
  })

  const loadAlarms = useCallback(
    (requestedPage = currentPage) => {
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
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Не удалось загрузить аварии',
          )
        })
        .finally(() => setLoading(false))
    },
    [activeStatusTab, currentPage, priorityFilter],
  )

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      loadAlarms()
      void getWorkspaceSettings()
        .then(setSettings)
        .catch(() => undefined)
    }, 0)

    return () => window.clearTimeout(timerId)
  }, [loadAlarms])

  useEffect(
    () =>
      connectRealtime((event) => {
        if (event.type === 'alarms:changed') {
          if (settings.alarmsAutoRefresh) {
            loadAlarms()
          }
        }
      }),
    [loadAlarms, settings.alarmsAutoRefresh],
  )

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
      return (
        display.priority === 'Критичная' &&
        display.status !== 'Закрыта' &&
        !soundedCriticalAlarmIdsRef.current.has(alarm.id)
      )
    })

    alarms.forEach((alarm) => {
      const display = toAlarmDisplayRow(alarm)
      if (display.priority === 'Критичная' && display.status !== 'Закрыта') {
        soundedCriticalAlarmIdsRef.current.add(alarm.id)
      }
    })

    if (!newCriticalAlarm) return

    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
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

  const preparedAlarms = alarms

  const displayAlarms = useMemo(
    () =>
      preparedAlarms.map((alarm) => ({
        alarm,
        display: toAlarmDisplayRow(alarm),
      })),
    [preparedAlarms],
  )

  const filteredAlarms = useMemo(
    () =>
      displayAlarms
        .filter(({ display }) => {
          const matchesStatus =
            activeStatusTab === 'all' ||
            getAlarmStatusTab(display.status) === activeStatusTab
          const matchesPriority =
            priorityFilter === 'all' || display.priority === priorityFilter

          return matchesStatus && matchesPriority
        })
        .sort((left, right) => {
          if (settings.alarmsDefaultSort === 'time') {
            return (
              new Date(right.alarm.occurredAt ?? 0).getTime() -
              new Date(left.alarm.occurredAt ?? 0).getTime()
            )
          }

          if (settings.alarmsDefaultSort === 'status') {
            const statusOrder = { Активна: 0, Принята: 1, Закрыта: 2 }
            return (
              statusOrder[left.display.status] -
              statusOrder[right.display.status]
            )
          }

          const priorityOrder = {
            Критичная: 0,
            Высокая: 1,
            Средняя: 2,
            Низкая: 3,
          }
          return (
            priorityOrder[left.display.priority] -
            priorityOrder[right.display.priority]
          )
        }),
    [
      activeStatusTab,
      displayAlarms,
      priorityFilter,
      settings.alarmsDefaultSort,
    ],
  )

  const selectedPriorityLabel =
    alarmPriorityOptions.find((option) => option.id === priorityFilter)
      ?.label ?? 'Все приоритеты'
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
      setAlarmFormError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось добавить аварию',
      )
    } finally {
      setSavingAlarm(false)
    }
  }

  return (
    <PageContainer className="alarms-page alarm-response-page">
      <header className="alarms-page__heading">
        <div>
          <h1>Мониторинг аварий</h1>
          <p>Активные аварийные сообщения и оповещения</p>
        </div>

        <div className="alarms-page__actions">
          {canConfirmAlarm(user?.position) ? (
            <button
              className="alarms-page__refresh alarms-page__refresh--primary"
              onClick={() => setAddModalOpen(true)}
              type="button"
            >
              <Plus aria-hidden="true" size={18} strokeWidth={2} />
              Добавить аварию
            </button>
          ) : null}
          <button
            className="alarms-page__refresh alarms-page__refresh--dark"
            onClick={() => loadAlarms()}
            type="button"
          >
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
      </section>

      {error ? <div className="alarms-page__error">{error}</div> : null}
      {isLoading ? (
        <div className="alarms-page__state">Загрузка аварий...</div>
      ) : null}

      <div className="alarms-page__filters">
        <div
          className="alarms-status-tabs"
          role="tablist"
          aria-label="Статус аварий"
        >
          {alarmStatusTabs.map((tab) => (
            <button
              aria-selected={activeStatusTab === tab.id}
              className={
                activeStatusTab === tab.id
                  ? 'alarms-status-tabs__button alarms-status-tabs__button--active'
                  : 'alarms-status-tabs__button'
              }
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

        <div className="alarms-priority-filter" ref={priorityMenuRef}>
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
            <FloatingMenu open={isPriorityFilterOpen} anchorRef={priorityMenuRef} onClose={() => setPriorityFilterOpen(false)} className="alarms-priority-filter__menu" role="listbox" label="Приоритет аварии">
              {alarmPriorityOptions.map((option) => (
                <button
                  aria-selected={priorityFilter === option.id}
                  className={
                    priorityFilter === option.id
                      ? 'alarms-priority-filter__option alarms-priority-filter__option--active'
                      : 'alarms-priority-filter__option'
                  }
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
            </FloatingMenu>
          ) : null}
        </div>
      </div>

      <div
        className="system-events__list"
        key={`${activeStatusTab}-${priorityFilter}`}
      >
        {filteredAlarms.map(({ alarm, display }) => (
          <AlarmMonitoringCard
            key={alarm.id}
            display={display}
            event={alarm}
            onOpen={openCase}
          />
        ))}
      </div>

      {!isLoading && preparedAlarms.length === 0 ? (
        <div className="alarms-page__state">Аварий пока нет</div>
      ) : null}

      {!isLoading &&
      preparedAlarms.length > 0 &&
      filteredAlarms.length === 0 ? (
        <div className="alarms-page__state">
          Нет аварий по выбранным фильтрам
        </div>
      ) : null}

      <Pagination
        ariaLabel="Пагинация аварий"
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        pages={pagination.pages}
        totalCount={pagination.count}
      />

      {selectedAlarmId ? (
        <AlarmCaseDialog
          key={selectedAlarmId}
          alarmId={selectedAlarmId}
          onClose={closeCase}
          onChanged={() => {
            void loadAlarms()
          }}
        />
      ) : null}

      {isAddModalOpen ? (
        <AddAlarmModal
          error={alarmFormError}
          form={alarmForm}
          isSaving={isSavingAlarm}
          onChange={(field, value) =>
            setAlarmForm((current) => ({ ...current, [field]: value }))
          }
          onClose={() => setAddModalOpen(false)}
          onSubmit={handleCreateAlarm}
        />
      ) : null}
    </PageContainer>
  )
}
