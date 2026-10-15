import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js'
import { AlertTriangle, Bell, Clock3, Download, Plus, Siren, Wrench } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Doughnut } from 'react-chartjs-2'
import { useNavigate } from 'react-router-dom'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { exportRowsToCsv, exportRowsToExcel, type ExportRow } from '../../../shared/lib/export-table'
import { ExportFormatModal, type ExportFormat } from '../../../shared/ui/export-format-modal'
import { confirmRepair, RepairDetailsModal, setRepairStatus, type RepairTask } from '../../../modules/analytics'

ChartJS.register(ArcElement, Tooltip, Legend)

type AlarmsResponse = {
  summary: {
    active: number
    closedToday: number
    critical: number
    high: number
    medium: number
  }
}

type NotificationsResponse = {
  unreadCount: number
}

type WorkdeskMetric = {
  icon: typeof Bell
  label: string
  tone: string
  value: number
}

const logExportDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: '2-digit',
  second: '2-digit',
  year: 'numeric',
})

function getRepairDateTime(repair: RepairTask) {
  const [day, month, year] = repair.date.split('.')
  const [startTime = '00:00'] = repair.time.split('-')
  return new Date(`${year}-${month}-${day}T${startTime}:00+03:00`)
}

function getRepairEndDateTime(repair: RepairTask) {
  const [day, month, year] = repair.date.split('.')
  const [, endTime = '23:59'] = repair.time.split('-')
  return new Date(`${year}-${month}-${day}T${endTime}:00+03:00`)
}

function getTodayRepairs(repairs: RepairTask[]) {
  const today = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date())

  return repairs.filter((repair) => repair.date === today && repair.status !== 'completed')
}

function getShiftRepairs(repairs: RepairTask[], currentTime: number) {
  return getTodayRepairs(repairs)
    .filter((repair) => repair.status === 'in-progress' || getRepairEndDateTime(repair).getTime() >= currentTime)
    .sort((left, right) => {
      if (left.status !== right.status) {
        return left.status === 'in-progress' ? -1 : 1
      }

      return getRepairDateTime(left).getTime() - getRepairDateTime(right).getTime()
    })
}

export function ProfileWorkdesk() {
  const navigate = useNavigate()
  const [repairs, setRepairs] = useState<RepairTask[]>([])
  const [alarmSummary, setAlarmSummary] = useState<AlarmsResponse['summary']>({
    active: 0,
    closedToday: 0,
    critical: 0,
    high: 0,
    medium: 0,
  })
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setLoading] = useState(true)
  const [isExportModalOpen, setExportModalOpen] = useState(false)
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const [detailsRepair, setDetailsRepair] = useState<RepairTask | null>(null)

  const loadWorkdesk = useCallback(() => {
    setLoading(true)
    return Promise.all([
      apiFetch<RepairTask[]>('/repairs').catch(() => []),
      apiFetch<AlarmsResponse>('/alarms?limit=1&page=1').catch(() => null),
      apiFetch<NotificationsResponse>('/profile/notifications?limit=1').catch(() => ({ unreadCount: 0 })),
    ])
      .then(([repairItems, alarmsResponse, notificationsResponse]) => {
        setRepairs(repairItems)
        setCurrentTime(Date.now())
        if (alarmsResponse?.summary) {
          setAlarmSummary(alarmsResponse.summary)
        }
        setUnreadCount(notificationsResponse.unreadCount)
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadWorkdesk()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadWorkdesk])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'repairs:changed' || event.type === 'alarms:changed' || event.type === 'notifications:new') {
      void loadWorkdesk()
    }
  }), [loadWorkdesk])

  const todayRepairs = useMemo(() => getTodayRepairs(repairs), [repairs])
  const shiftRepairs = useMemo(() => getShiftRepairs(repairs, currentTime), [currentTime, repairs])
  const metrics: WorkdeskMetric[] = [
    { icon: Siren, label: 'Активные аварии', tone: 'text-[#dc2626] bg-[#fee2e2]', value: alarmSummary.active },
    { icon: AlertTriangle, label: 'Критичные', tone: 'text-[#b91c1c] bg-[#fef2f2]', value: alarmSummary.critical },
    { icon: Wrench, label: 'Ремонты сегодня', tone: 'text-[#2563eb] bg-[#eff6ff]', value: todayRepairs.length },
    { icon: Bell, label: 'Непрочитанные', tone: 'text-[#7c3aed] bg-[#f5f3ff]', value: unreadCount },
  ]
  const repairChartData = {
    labels: ['Запланированы', 'В работе', 'Завершены'],
    datasets: [
      {
        backgroundColor: ['#93c5fd', '#111827', '#86efac'],
        borderWidth: 0,
        data: [
          repairs.filter((repair) => repair.status === 'planned').length,
          repairs.filter((repair) => repair.status === 'in-progress').length,
          repairs.filter((repair) => repair.status === 'completed').length,
        ],
      },
    ],
  }

  function handleExportLogs(format: ExportFormat) {
    type LogsResponse = {
      items: Array<{
        auditId?: number
        createdAt?: string
        event?: string
        ipAddress?: string
        object?: string
        status?: string
        user?: string
      }>
    }

    apiFetch<LogsResponse>('/logs?scope=auth&limit=100&page=1')
      .then((response) => {
        const rows: ExportRow[] = response.items.map((log) => ({
          ID: log.auditId ?? '',
          Время: log.createdAt ? logExportDateFormatter.format(new Date(log.createdAt)) : '',
          Пользователь: log.user ?? '',
          Событие: log.event ?? '',
          Объект: log.object ?? '',
          'IP-адрес': log.ipAddress ?? '',
          Статус: log.status ?? '',
        }))
        if (format === 'excel') {
          exportRowsToExcel('auth-logs.xls', rows)
          return
        }

        exportRowsToCsv('auth-logs.csv', rows)
      })
      .catch(() => undefined)
  }

  function handleCommentAdded(repairId: string) {
    setRepairs((currentRepairs) => (
      currentRepairs.map((repair) => (
        repair.id === repairId
          ? { ...repair, commentsCount: (repair.commentsCount ?? 0) + 1 }
          : repair
      ))
    ))
    setDetailsRepair((currentRepair) => (
      currentRepair?.id === repairId
        ? { ...currentRepair, commentsCount: (currentRepair.commentsCount ?? 0) + 1 }
        : currentRepair
    ))
  }

  async function handleTakeRepairToWork(repair: RepairTask) {
    const confirmedRepair = await confirmRepair(repair)

    updateRepairInState(confirmedRepair)
  }

  async function handleCompleteRepair(repair: RepairTask) {
    const completedRepair = await setRepairStatus(repair, 'completed')

    updateRepairInState(completedRepair)
  }

  function updateRepairInState(updatedRepair: RepairTask) {
    setRepairs((currentRepairs) => (
      currentRepairs.map((currentRepair) => (
        currentRepair.id === updatedRepair.id ? updatedRepair : currentRepair
      ))
    ))
    setDetailsRepair((currentRepair) => (
      currentRepair?.id === updatedRepair.id ? updatedRepair : currentRepair
    ))
  }

  return (
    <section className="grid gap-5">
      <div className="grid grid-cols-4 gap-3 max-[1180px]:grid-cols-2 max-[680px]:grid-cols-1">
        {metrics.map((metric) => {
          const Icon = metric.icon
          return (
            <article className="rounded-lg border border-[#e5e7eb] bg-white p-4" key={metric.label}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="m-0 text-[13px] text-[#6b7280]">{metric.label}</p>
                  <strong className="block pt-2 text-[28px] leading-8 text-[#111827]">{isLoading ? '...' : metric.value}</strong>
                </div>
                <span className={`grid h-10 w-10 place-items-center rounded-md ${metric.tone}`}>
                  <Icon size={18} />
                </span>
              </div>
            </article>
          )
        })}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-5 max-[1040px]:grid-cols-1">
        <section className="grid gap-4 rounded-lg border border-[#e5e7eb] bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="m-0 text-[20px] font-semibold text-[#111827]">Моя смена сейчас</h2>
              <p className="m-0 pt-1 text-[14px] text-[#6b7280]">Короткая сводка того, что требует внимания</p>
            </div>
            <span className="rounded-md bg-[#f3f4f6] px-2.5 py-1 text-[12px] font-medium text-[#374151]">
              {new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <div className="grid gap-3">
            {shiftRepairs.length ? (
              shiftRepairs.slice(0, 3).map((repair) => (
                <button className="flex items-start gap-3 rounded-md border border-[#e5e7eb] p-3 text-left transition hover:border-[#cbd5e1] hover:bg-[#f9fafb]" key={repair.id} onClick={() => setDetailsRepair(repair)} type="button">
                  <span className={`grid h-9 w-9 place-items-center rounded-md ${repair.status === 'in-progress' ? 'bg-[#111827] text-white' : 'bg-[#eff6ff] text-[#2563eb]'}`}><Clock3 size={16} /></span>
                  <div>
                    <strong className="block text-[14px] text-[#111827]">{repair.status === 'in-progress' ? 'Текущий ремонт' : 'Ближайший ремонт'}: {repair.equipment}</strong>
                    <p className="m-0 pt-1 text-[13px] text-[#6b7280]">{repair.substation} • {repair.date} • {repair.time}</p>
                  </div>
                </button>
              ))
            ) : (
              <div className="rounded-md border border-dashed border-[#d1d5db] px-4 py-6 text-center text-[14px] text-[#6b7280]">Ближайших ремонтов нет</div>
            )}

            {alarmSummary.critical > 0 ? (
              <button className="flex items-start gap-3 rounded-md border border-[#fecaca] bg-[#fef2f2] p-3 text-left transition hover:bg-[#fee2e2]" onClick={() => navigate('/alarms')} type="button">
                <span className="grid h-9 w-9 place-items-center rounded-md bg-[#fee2e2] text-[#dc2626]"><AlertTriangle size={16} /></span>
                <div>
                  <strong className="block text-[14px] text-[#991b1b]">Есть критичные аварии</strong>
                  <p className="m-0 pt-1 text-[13px] text-[#7f1d1d]">Проверьте активные события перед продолжением работ</p>
                </div>
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-3 gap-3 max-[780px]:grid-cols-1">
            <button className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#111827] bg-[#111827] px-4 text-[14px] font-medium text-white" onClick={() => navigate('/statistics?tab=repairs&action=create-repair')} type="button">
              <Plus size={16} />
              Создать ремонт
            </button>
            <button className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#d1d5db] bg-white px-4 text-[14px] font-medium text-[#111827]" onClick={() => navigate('/alarms')} type="button">
              <Siren size={16} />
              Открыть аварии
            </button>
            <button className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#d1d5db] bg-white px-4 text-[14px] font-medium text-[#111827]" onClick={() => setExportModalOpen(true)} type="button">
              <Download size={16} />
              Экспорт логов
            </button>
          </div>
        </section>

        <section className="rounded-lg border border-[#e5e7eb] bg-white p-5">
          <h2 className="m-0 text-[18px] font-semibold text-[#111827]">Статусы ремонтов</h2>
          <div className="mx-auto mt-4 h-[220px] max-w-[240px]">
            <Doughnut
              data={repairChartData}
              options={{
                cutout: '68%',
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: { boxWidth: 10, color: '#4b5563', font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </section>
      </div>

      <section className="rounded-lg border border-[#e5e7eb] bg-white p-5">
        <h2 className="m-0 text-[18px] font-semibold text-[#111827]">Ремонты на сегодня</h2>
        <div className="mt-4 grid gap-3">
          {todayRepairs.length ? todayRepairs.slice(0, 4).map((repair) => (
            <article className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-[#f9fafb] px-3 py-3" key={repair.id}>
              <div>
                <strong className="block text-[14px] text-[#111827]">{repair.equipment} • {repair.repairType}</strong>
                <span className="text-[13px] text-[#6b7280]">{repair.substation} • {repair.time} • {repair.priority}</span>
              </div>
              <span className="rounded-md bg-white px-2 py-1 text-[12px] font-medium text-[#374151]">{repair.status === 'in-progress' ? 'В работе' : 'Запланирован'}</span>
            </article>
          )) : (
            <p className="m-0 rounded-md border border-dashed border-[#d1d5db] px-4 py-6 text-center text-[14px] text-[#6b7280]">На сегодня ремонтов нет</p>
          )}
        </div>
      </section>

      <ExportFormatModal
        description="Скачать последние события аккаунта."
        isOpen={isExportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onSelect={(format) => {
          setExportModalOpen(false)
          handleExportLogs(format)
        }}
      />
      <RepairDetailsModal
        isOpen={Boolean(detailsRepair)}
        onClose={() => setDetailsRepair(null)}
        onCommentAdded={handleCommentAdded}
        onCompleteRepair={handleCompleteRepair}
        onTakeToWork={handleTakeRepairToWork}
        repair={detailsRepair}
        showStatusActions
        showTakeToWork
      />
    </section>
  )
}
