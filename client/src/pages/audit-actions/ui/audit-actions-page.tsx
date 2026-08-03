import { Download, FileClock, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { exportRowsToCsv, exportRowsToExcel, type ExportRow } from '../../../shared/lib/export-table'
import { ExportFormatModal, type ExportFormat } from '../../../shared/ui/export-format-modal'
import { PageContainer } from '../../../shared/ui/page-container'
import { Pagination } from '../../../shared/ui/pagination'
import {
  demoLogs,
  eventTypeOptions,
  objectOptions,
  periodOptions,
  userOptions,
  statusLabels,
  type AuditLog,
  type AuditPeriodFilter,
} from '../../../widgets/logs-table/model/logs'
import { LogsFilters, type LogsFilterOption } from '../../../widgets/logs-table/ui/logs-filters'

const eventOptions: LogsFilterOption[] = [
  { value: 'all', label: 'Тип события' },
  { value: 'role', label: 'Роли' },
  { value: 'security', label: 'Безопасность' },
  { value: 'repair', label: 'Ремонты' },
  ...eventTypeOptions.map((event) => ({ value: event, label: event })),
  { value: 'Принятие аварии', label: 'Принятие аварии' },
  { value: 'Закрытие аварии', label: 'Закрытие аварии' },
  { value: 'Изменение приоритета аварии', label: 'Изменение приоритета аварии' },
]

const auditUserOptions: LogsFilterOption[] = [
  { value: 'all', label: 'Пользователь' },
  ...userOptions.map((user) => ({ value: user, label: user })),
]

const auditObjectOptions: LogsFilterOption[] = [
  { value: 'all', label: 'Объект' },
  ...objectOptions.map((object) => ({ value: object, label: object })),
  { value: 'Авария', label: 'Авария' },
  { value: 'Конфигурации', label: 'Конфигурации' },
  { value: 'Безопасность', label: 'Безопасность' },
]

const auditPeriodOptions: LogsFilterOption[] = [
  ...periodOptions.map((period) => ({ value: period.value, label: period.label })),
]
const auditPageLimit = 10

type LogsResponse = {
  count: number
  items: Array<Partial<AuditLog>>
  pages: number
}

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: '2-digit',
  second: '2-digit',
  year: 'numeric',
})

function normalizeLog(log: Partial<AuditLog>, index: number): AuditLog {
  return {
    id: log.id ?? `audit-${index}`,
    auditId: Number(log.auditId ?? 0),
    createdAt: log.createdAt ?? new Date().toISOString(),
    event: log.event ?? '',
    ipAddress: log.ipAddress ?? '',
    object: log.object ?? '',
    status: log.status ?? 'success',
    user: log.user ?? 'admin',
  }
}

function buildExportRows(logs: AuditLog[]): ExportRow[] {
  return logs.map((log) => ({
    ID: log.auditId,
    Время: dateFormatter.format(new Date(log.createdAt)),
    Пользователь: log.user,
    Действие: log.event,
    Объект: log.object,
    'IP-адрес': log.ipAddress,
    Статус: statusLabels[log.status],
  }))
}

export function AuditActionsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [period, setPeriod] = useState<AuditPeriodFilter>('all')
  const [user, setUser] = useState('all')
  const [eventType, setEventType] = useState('all')
  const [object, setObject] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [error, setError] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [isExportModalOpen, setExportModalOpen] = useState(false)
  const [pagination, setPagination] = useState({ count: 0, pages: 1 })

  const loadLogs = useCallback((signal?: AbortSignal) => {
    const params = new URLSearchParams({
      limit: String(auditPageLimit),
      page: String(currentPage),
      scope: 'audit',
    })

    if (period !== 'all') params.set('period', period)
    if (user !== 'all') params.set('user', user)
    if (eventType !== 'all') params.set('eventType', eventType)
    if (object !== 'all') params.set('object', object)
    if (dateFrom) params.set('dateFrom', dateFrom)
    if (dateTo) params.set('dateTo', dateTo)

    return apiFetch<LogsResponse>(`/logs?${params.toString()}`, { signal })
      .then((response) => {
        setLogs(response.items.map(normalizeLog))
        setPagination({ count: response.count, pages: response.pages })
        if (currentPage > response.pages) {
          setCurrentPage(response.pages)
        }
        setError('')
      })
      .catch((requestError: unknown) => {
        if ((requestError as { name?: string }).name !== 'AbortError') {
          setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить аудит')
          setLogs(demoLogs.slice((currentPage - 1) * auditPageLimit, currentPage * auditPageLimit))
          setPagination({ count: demoLogs.length, pages: Math.max(1, Math.ceil(demoLogs.length / auditPageLimit)) })
        }
      })
  }, [currentPage, dateFrom, dateTo, eventType, object, period, user])

  useEffect(() => {
    const controller = new AbortController()
    loadLogs(controller.signal)

    return () => controller.abort()
  }, [loadLogs])

  useEffect(() => connectRealtime((event) => {
    if (
      event.type === 'security:changed' ||
      (event.type === 'logs:changed' && (!event.scope || event.scope === 'audit'))
    ) {
      loadLogs()
    }
  }), [loadLogs])

  const rows = useMemo(() => logs, [logs])

  const loadExportLogs = useCallback(() => {
    const params = new URLSearchParams({
      limit: '100',
      page: '1',
      scope: 'audit',
    })

    if (period !== 'all') params.set('period', period)
    if (user !== 'all') params.set('user', user)
    if (eventType !== 'all') params.set('eventType', eventType)
    if (object !== 'all') params.set('object', object)
    if (dateFrom) params.set('dateFrom', dateFrom)
    if (dateTo) params.set('dateTo', dateTo)

    return apiFetch<LogsResponse>(`/logs?${params.toString()}`)
      .then((response) => response.items.map(normalizeLog))
      .catch(() => rows)
  }, [dateFrom, dateTo, eventType, object, period, rows, user])

  function handleExport(format: ExportFormat) {
    setExportModalOpen(false)
    void loadExportLogs().then((exportLogs) => {
      const rowsForExport = buildExportRows(exportLogs)
      if (format === 'excel') {
        exportRowsToExcel('audit-actions.xls', rowsForExport)
        return
      }

      exportRowsToCsv('audit-actions.csv', rowsForExport)
    })
  }

  return (
    <PageContainer className="logging-page">
      <header className="flex min-h-14 items-start justify-between gap-6 max-[780px]:flex-col">
        <div>
          <h1 className="m-0 text-[30px] font-semibold leading-9 text-[#111827]">Аудит действий</h1>
          <p className="m-0 text-[14px] leading-5 text-[#6b7280]">
            Действия пользователей внутри системы: аварии, настройки, объекты и изменения данных
          </p>
        </div>
        <button
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#d8e0ea] bg-white px-4 text-[13px] font-semibold text-[#111827] transition hover:border-[#111827]"
          onClick={() => setExportModalOpen(true)}
          type="button"
        >
          <Download aria-hidden="true" size={18} />
          Экспорт
        </button>
      </header>

      <ExportFormatModal
        description="Скачать аудит действий с учетом текущих фильтров."
        isOpen={isExportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onSelect={handleExport}
      />

      <LogsFilters
        dateFrom={dateFrom}
        dateTo={dateTo}
        eventOptions={eventOptions}
        eventType={eventType}
        object={object}
        objectOptions={auditObjectOptions}
        onDateFromChange={(value) => {
          setDateFrom(value)
          setCurrentPage(1)
        }}
        onDateToChange={(value) => {
          setDateTo(value)
          setCurrentPage(1)
        }}
        onEventTypeChange={(value) => {
          setEventType(value)
          setCurrentPage(1)
        }}
        onObjectChange={(value) => {
          setObject(value)
          setCurrentPage(1)
        }}
        onPeriodChange={(value) => {
          setPeriod(value as AuditPeriodFilter)
          setCurrentPage(1)
        }}
        onUserChange={(value) => {
          setUser(value)
          setCurrentPage(1)
        }}
        period={period}
        periodOptions={auditPeriodOptions}
        user={user}
        userOptions={auditUserOptions}
      />

      {error ? <div className="alarms-page__error">{error}</div> : null}

      <div className="system-events__list">
        {rows.map((log) => (
          <article className={`event-card event-card--${log.status === 'error' ? 'red' : log.status === 'warning' ? 'yellow' : 'blue'}`} key={log.id}>
            <div className="event-card__icon">
              <FileClock aria-hidden="true" size={20} strokeWidth={2} />
            </div>
            <div className="event-card__content">
              <div className="event-card__meta">
                <strong>{dateFormatter.format(new Date(log.createdAt))}</strong>
                <span>#{log.auditId || '—'}</span>
                <span className="event-card__badge">Аудит</span>
              </div>
              <h3>{log.event}</h3>
              <div className="event-card__details">
                <p className="event-card__line">
                  <ShieldCheck aria-hidden="true" size={14} strokeWidth={2} />
                  <span>Пользователь:</span>
                  <span>{log.user}</span>
                </p>
                <p>Объект: {log.object || '—'}</p>
                <p>IP-адрес: {log.ipAddress || '—'}</p>
              </div>
              <div className="event-card__statuses">
                <span>Статус:</span>
                <span className="event-card__status">{statusLabels[log.status]}</span>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Pagination
        ariaLabel="Пагинация аудита действий"
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        pages={pagination.pages}
        totalCount={pagination.count}
      />
    </PageContainer>
  )
}
