import { Download } from 'lucide-react'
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
  type AuditLog,
  type AuditPeriodFilter,
} from '../../../widgets/logs-table/model/logs'
import { LogsTable } from '../../../widgets/logs-table/ui/logs-table'
import { LogsFilters, type LogsFilterOption } from '../../../widgets/logs-table/ui/logs-filters'

const eventOptions: LogsFilterOption[] = [
  { value: 'all', label: 'Тип события' },
  ...eventTypeOptions.map((event) => ({
    value: event === 'Авторизация' ? 'auth' : event,
    label: event,
  })),
]

const auditUserOptions: LogsFilterOption[] = [
  { value: 'all', label: 'Пользователь' },
  ...userOptions.map((user) => ({ value: user, label: user })),
]

const auditObjectOptions: LogsFilterOption[] = [
  { value: 'all', label: 'Объект' },
  ...objectOptions.map((object) => ({ value: object, label: object })),
]

const auditPeriodOptions: LogsFilterOption[] = [
  ...periodOptions.map((period) => ({ value: period.value, label: period.label })),
]
const logsPageLimit = 10

type LogsResponse = {
  count: number
  items: Array<Partial<AuditLog>>
  pages: number
}

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function normalizeLog(log: Partial<AuditLog>, index: number): AuditLog {
  return {
    id: log.id ?? `audit-${index}`,
    auditId: Number(log.auditId ?? 0),
    createdAt: log.createdAt ?? new Date().toISOString(),
    user: log.user ?? 'admin',
    event: log.event ?? '',
    object: log.object ?? '',
    ipAddress: log.ipAddress ?? '',
    status: log.status ?? 'success',
    denialReason: log.denialReason,
    denialReasonCode: log.denialReasonCode,
  }
}

function filterLogs(logs: AuditLog[], period: AuditPeriodFilter, user: string, eventType: string, object: string) {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  return logs.filter((log) => {
    const createdAt = new Date(log.createdAt)
    const matchesPeriod =
      period === 'all' ||
      (period === 'today' && createdAt >= todayStart) ||
      (period === '7d' && createdAt >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)) ||
      (period === '30d' && createdAt >= new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000))
    const matchesUser = user === 'all' || log.user === user
    const matchesEvent =
      eventType === 'all' ||
      log.event === eventType ||
      (eventType === 'auth' && ['Вошел в аккаунт', 'Вышел из аккаунта', 'Зарегистрировался'].includes(log.event))
    const matchesObject = object === 'all' || log.object === object

    return matchesPeriod && matchesUser && matchesEvent && matchesObject
  })
}

function buildExportRows(logs: AuditLog[]): ExportRow[] {
  return logs.map((log) => ({
    ID: log.auditId,
    Время: dateFormatter.format(new Date(log.createdAt)),
    Пользователь: log.user,
    Событие: log.event,
    Объект: log.object,
    'IP-адрес': log.ipAddress,
    Статус: log.status,
  }))
}

export function LoggingPage() {
  const [logs, setLogs] = useState<AuditLog[]>(demoLogs)
  const [period, setPeriod] = useState<AuditPeriodFilter>('all')
  const [user, setUser] = useState('all')
  const [eventType, setEventType] = useState('all')
  const [object, setObject] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [isExportModalOpen, setExportModalOpen] = useState(false)
  const [pagination, setPagination] = useState({ count: 0, pages: 1 })

  const loadLogs = useCallback((signal?: AbortSignal) => {
    const params = new URLSearchParams({
      limit: String(logsPageLimit),
      page: String(currentPage),
    })

    if (period !== 'all') params.set('period', period)
    if (user !== 'all') params.set('user', user)
    if (eventType !== 'all') params.set('eventType', eventType)
    if (object !== 'all') params.set('object', object)
    if (dateFrom) params.set('dateFrom', dateFrom)
    if (dateTo) params.set('dateTo', dateTo)

    params.set('scope', 'auth')

    return apiFetch<LogsResponse>(`/logs?${params.toString()}`, {
      signal,
    })
      .then((response) => {
        setLogs(response.items.map(normalizeLog))
        setPagination({ count: response.count, pages: response.pages })
        if (currentPage > response.pages) {
          setCurrentPage(response.pages)
        }
      })
      .catch((error: unknown) => {
        if ((error as { name?: string }).name !== 'AbortError') {
          const fallback = filterLogs(demoLogs, period, user, eventType, object)
          setLogs(fallback.slice((currentPage - 1) * logsPageLimit, currentPage * logsPageLimit))
          setPagination({ count: fallback.length, pages: Math.max(1, Math.ceil(fallback.length / logsPageLimit)) })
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
      event.type === 'auth:changed' ||
      (event.type === 'logs:changed' && (!event.scope || event.scope === 'auth'))
    ) {
      loadLogs()
    }
  }), [loadLogs])

  const visibleLogs = useMemo(
    () => filterLogs(logs, period, user, eventType, object),
    [eventType, logs, object, period, user],
  )

  const loadExportLogs = useCallback(() => {
    const params = new URLSearchParams({
      limit: '100',
      page: '1',
      scope: 'auth',
    })

    if (period !== 'all') params.set('period', period)
    if (user !== 'all') params.set('user', user)
    if (eventType !== 'all') params.set('eventType', eventType)
    if (object !== 'all') params.set('object', object)
    if (dateFrom) params.set('dateFrom', dateFrom)
    if (dateTo) params.set('dateTo', dateTo)

    return apiFetch<LogsResponse>(`/logs?${params.toString()}`)
      .then((response) => response.items.map(normalizeLog))
      .catch(() => visibleLogs)
  }, [dateFrom, dateTo, eventType, object, period, user, visibleLogs])

  const handleExport = (format: ExportFormat) => {
    setExportModalOpen(false)
    void loadExportLogs().then((exportLogs) => {
      const rows = buildExportRows(exportLogs)
      if (format === 'excel') {
        exportRowsToExcel('auth-logs.xls', rows)
        return
      }

      exportRowsToCsv('auth-logs.csv', rows)
    })
  }

  return (
    <PageContainer className="logging-page">
      <header className="flex min-h-14 items-start justify-between gap-6 max-[780px]:flex-col">
        <div>
          <h1 className="m-0 text-[30px] font-semibold leading-9 text-[#111827]">Логирование</h1>
          <p className="m-0 text-[14px] leading-5 text-[#6b7280]">
            Только события аккаунта: вход, выход, регистрация, блокировки и изменения профиля
          </p>
        </div>

        <button
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#d8e0ea] bg-white px-4 text-[13px] font-semibold text-[#111827] transition hover:border-[#111827]"
          onClick={() => setExportModalOpen(true)}
          type="button"
        >
          <Download size={16} />
          Экспорт
        </button>
      </header>

      <ExportFormatModal
        description="Скачать события аккаунта с учетом текущих фильтров."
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

      <div className="motion-section mt-[21px]" key={`${period}-${user}-${eventType}-${object}-${dateFrom}-${dateTo}`}>
        <LogsTable logs={visibleLogs} />
      </div>

      <Pagination
        ariaLabel="Пагинация логирования"
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        pages={pagination.pages}
        totalCount={pagination.count}
      />
    </PageContainer>
  )
}
