import { Download } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { PageContainer } from '../../../shared/ui/page-container'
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

type SelectOption = {
  value: string
  label: string
}

const eventOptions: SelectOption[] = [
  { value: 'all', label: 'Тип события' },
  ...eventTypeOptions.map((event) => ({
    value: event === 'Авторизация' ? 'auth' : event,
    label: event,
  })),
]

const auditUserOptions: SelectOption[] = [
  { value: 'all', label: 'Пользователь' },
  ...userOptions.map((user) => ({ value: user, label: user })),
]

const auditObjectOptions: SelectOption[] = [
  { value: 'all', label: 'Объект' },
  ...objectOptions.map((object) => ({ value: object, label: object })),
]

const auditPeriodOptions: SelectOption[] = [
  { value: 'all', label: 'Период' },
  ...periodOptions.map((period) => ({ value: period.value, label: period.label })),
]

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

function downloadFile(fileName: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

function formatCsvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`
}

function buildExportRows(logs: AuditLog[]) {
  return logs.map((log) => [
    log.auditId,
    dateFormatter.format(new Date(log.createdAt)),
    log.user,
    log.event,
    log.object,
    log.ipAddress,
    log.status,
  ])
}

function FiltersSelect({
  label,
  onChange,
  options,
  value,
  wide = false,
}: {
  label: string
  onChange: (value: string) => void
  options: SelectOption[]
  value: string
  wide?: boolean
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${wide ? 'min-w-[320px] flex-1' : 'w-[176px]'} max-[900px]:w-full`}>
      <span className="text-[12px] font-medium leading-[16px] text-[#52627a]">{label}</span>
      <select
        className="h-10 w-full cursor-pointer rounded-md border border-[#d8e0ea] bg-white px-3 text-[13px] font-medium leading-4 text-[#111827] outline-none transition focus:border-[#111827]"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function LoggingPage() {
  const [logs, setLogs] = useState<AuditLog[]>(demoLogs)
  const [period, setPeriod] = useState<AuditPeriodFilter>('all')
  const [user, setUser] = useState('all')
  const [eventType, setEventType] = useState('all')
  const [object, setObject] = useState('all')

  const loadLogs = useCallback((signal?: AbortSignal) => {
    const params = new URLSearchParams()

    if (period !== 'all') params.set('period', period)
    if (user !== 'all') params.set('user', user)
    if (eventType !== 'all') params.set('eventType', eventType)
    if (object !== 'all') params.set('object', object)

    return apiFetch<Array<Partial<AuditLog>>>(`/logs?${params.toString()}`, {
      signal,
    })
      .then((items: Array<Partial<AuditLog>>) => setLogs(items.map(normalizeLog)))
      .catch((error: unknown) => {
        if ((error as { name?: string }).name !== 'AbortError') {
          setLogs(filterLogs(demoLogs, period, user, eventType, object))
        }
      })
  }, [eventType, object, period, user])

  useEffect(() => {
    const controller = new AbortController()
    loadLogs(controller.signal)

    return () => controller.abort()
  }, [loadLogs])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'auth:changed') {
      loadLogs()
    }
  }), [loadLogs])

  const visibleLogs = useMemo(
    () => filterLogs(logs, period, user, eventType, object),
    [eventType, logs, object, period, user],
  )

  const handleCsvExport = () => {
    const header = ['ID', 'Время', 'Пользователь', 'Событие', 'Объект', 'IP-адрес', 'Статус']
    const rows = [header, ...buildExportRows(visibleLogs)]
    const content = rows.map((row) => row.map(formatCsvCell).join(';')).join('\n')
    downloadFile('audit-actions.csv', content, 'text/csv;charset=utf-8')
  }

  const handleExcelExport = () => {
    const rows = buildExportRows(visibleLogs)
    const htmlRows = [
      ['ID', 'Время', 'Пользователь', 'Событие', 'Объект', 'IP-адрес', 'Статус'],
      ...rows,
    ]
      .map((row) => `<tr>${row.map((cell) => `<td>${String(cell)}</td>`).join('')}</tr>`)
      .join('')
    downloadFile(
      'audit-actions.xls',
      `<table>${htmlRows}</table>`,
      'application/vnd.ms-excel;charset=utf-8',
    )
  }

  return (
    <PageContainer className="logging-page">
      <header className="flex min-h-14 items-start justify-between gap-6 max-[780px]:flex-col">
        <div>
          <h1 className="m-0 text-[30px] font-semibold leading-9 text-[#111827]">Логирование</h1>
          <p className="m-0 text-[14px] leading-5 text-[#6b7280]">
            Журнал действий пользователей, событий устройств и изменений объектов
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#d8e0ea] bg-white px-4 text-[13px] font-semibold text-[#111827] transition hover:border-[#111827]"
            onClick={handleCsvExport}
            type="button"
          >
            <Download size={16} />
            Экспорт CSV
          </button>
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#d8e0ea] bg-white px-4 text-[13px] font-semibold text-[#111827] transition hover:border-[#111827]"
            onClick={handleExcelExport}
            type="button"
          >
            <Download size={16} />
            Экспорт XLSX
          </button>
        </div>
      </header>

      <section className="mt-[21px] rounded-lg border border-[#e5e7eb] bg-white px-[21px] py-[18px]">
        <div className="mb-3 text-[14px] font-semibold leading-5 text-[#26364d]">Фильтры</div>
        <div className="flex flex-wrap items-end gap-3">
          <FiltersSelect
            label="Период"
            onChange={(value) => setPeriod(value as AuditPeriodFilter)}
            options={auditPeriodOptions}
            value={period}
          />
          <FiltersSelect label="Пользователь" onChange={setUser} options={auditUserOptions} value={user} />
          <FiltersSelect label="Тип события" onChange={setEventType} options={eventOptions} value={eventType} wide />
          <FiltersSelect label="Объект" onChange={setObject} options={auditObjectOptions} value={object} wide />
        </div>
      </section>

      <div className="motion-section mt-[21px]" key={`${period}-${user}-${eventType}-${object}`}>
        <LogsTable logs={visibleLogs} />
      </div>
    </PageContainer>
  )
}
