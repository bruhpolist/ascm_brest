import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Wrench } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { defaultWorkspaceSettings, getWorkspaceSettings, type WorkspaceSettings } from '../../../shared/api/profile-settings'
import { confirmRepair, RepairDetailsModal, setRepairStatus, type RepairTask } from '../../../modules/analytics'

type CalendarDay = {
  date: Date
  dayNumber: number
  isoDate: string
  label: string
  weekday: string
}

const dateKeyFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const compactDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
})

const monthTitleFormatter = new Intl.DateTimeFormat('ru-RU', {
  month: 'long',
  year: 'numeric',
})

const weekDayLabels = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date: Date, amount: number) {
  const nextDate = new Date(date)
  nextDate.setDate(nextDate.getDate() + amount)
  return nextDate
}

function getMonday(date: Date) {
  const nextDate = new Date(date)
  const day = nextDate.getDay() === 0 ? 7 : nextDate.getDay()
  nextDate.setHours(0, 0, 0, 0)
  nextDate.setDate(nextDate.getDate() - day + 1)
  return nextDate
}

function getCalendarDays(startDate: Date, endDate: Date) {
  const start = startOfDay(startDate)
  const end = startOfDay(endDate)
  const daysCount = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1)

  return Array.from({ length: daysCount }, (_, index): CalendarDay => {
    const date = addDays(start, index)
    return {
      date,
      dayNumber: date.getDay() === 0 ? 7 : date.getDay(),
      isoDate: date.toISOString(),
      label: dateKeyFormatter.format(date),
      weekday: new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date),
    }
  })
}

function buildMonthDays(monthDate: Date) {
  const firstDay = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1)
  const startOffset = (firstDay.getDay() + 6) % 7
  const startDate = addDays(firstDay, -startOffset)

  return Array.from({ length: 42 }, (_, index) => addDays(startDate, index))
}

function getRepairDateTime(repair: RepairTask) {
  const [day, month, year] = repair.date.split('.')
  const [startTime = '00:00'] = repair.time.split('-')
  return new Date(`${year}-${month}-${day}T${startTime}:00+03:00`)
}

function getRepairStatusLabel(status: RepairTask['status']) {
  if (status === 'in-progress') return 'В работе'
  if (status === 'completed') return 'Завершен'
  return 'Запланирован'
}

function getRepairTone(status: RepairTask['status']) {
  if (status === 'in-progress') return 'border-[#111827] bg-[#111827] text-white'
  if (status === 'completed') return 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
  return 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]'
}

export function ProfileWorkCalendar() {
  const [repairs, setRepairs] = useState<RepairTask[]>([])
  const [settings, setSettings] = useState<WorkspaceSettings>(defaultWorkspaceSettings)
  const [isLoading, setLoading] = useState(true)
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const currentWeekStart = useMemo(() => getMonday(new Date()), [])
  const currentWeekEnd = useMemo(() => addDays(currentWeekStart, 6), [currentWeekStart])
  const [rangeStart, setRangeStart] = useState(currentWeekStart)
  const [rangeEnd, setRangeEnd] = useState(currentWeekEnd)
  const [draftStart, setDraftStart] = useState(currentWeekStart)
  const [draftEnd, setDraftEnd] = useState(currentWeekEnd)
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(currentWeekStart.getFullYear(), currentWeekStart.getMonth(), 1))
  const [isRangePickerOpen, setRangePickerOpen] = useState(false)
  const [detailsRepair, setDetailsRepair] = useState<RepairTask | null>(null)

  const loadCalendar = useCallback(() => {
    setLoading(true)
    return Promise.all([
      apiFetch<RepairTask[]>('/repairs').catch(() => []),
      getWorkspaceSettings().catch(() => defaultWorkspaceSettings),
    ])
      .then(([repairItems, workspaceSettings]) => {
        setRepairs(repairItems)
        setSettings(workspaceSettings)
        setCurrentTime(Date.now())
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadCalendar()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadCalendar])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'repairs:changed') {
      void loadCalendar()
    }
  }), [loadCalendar])

  const calendarDays = useMemo(() => getCalendarDays(rangeStart, rangeEnd), [rangeEnd, rangeStart])
  const rangeLabel = `${compactDateFormatter.format(rangeStart)}-${dateKeyFormatter.format(rangeEnd)}`
  const nextItems = useMemo(() => (
    repairs
      .filter((repair) => repair.status !== 'completed' && getRepairDateTime(repair).getTime() >= currentTime)
      .sort((left, right) => getRepairDateTime(left).getTime() - getRepairDateTime(right).getTime())
      .slice(0, 6)
  ), [currentTime, repairs])
  const repairsInRange = useMemo(() => (
    repairs.filter((repair) => calendarDays.some((day) => day.label === repair.date))
  ), [calendarDays, repairs])

  function handleDraftDayClick(date: Date) {
    const normalizedDate = startOfDay(date)

    if (dateKeyFormatter.format(draftStart) !== dateKeyFormatter.format(draftEnd)) {
      setDraftStart(normalizedDate)
      setDraftEnd(normalizedDate)
      return
    }

    const start = normalizedDate < draftStart ? normalizedDate : draftStart
    const rawEnd = normalizedDate < draftStart ? draftStart : normalizedDate
    const cappedEnd = addDays(start, 13)

    setDraftStart(start)
    setDraftEnd(rawEnd > cappedEnd ? cappedEnd : rawEnd)
  }

  function applyCurrentWeek() {
    setDraftStart(currentWeekStart)
    setDraftEnd(currentWeekEnd)
    setRangeStart(currentWeekStart)
    setRangeEnd(currentWeekEnd)
    setVisibleMonth(new Date(currentWeekStart.getFullYear(), currentWeekStart.getMonth(), 1))
    setRangePickerOpen(false)
  }

  function applyDraftRange() {
    setRangeStart(draftStart)
    setRangeEnd(draftEnd)
    setRangePickerOpen(false)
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
      <div className="rounded-lg border border-[#e5e7eb] bg-white p-5">
        <div className="relative flex items-start justify-between gap-4 max-[720px]:flex-col">
          <div>
            <h2 className="m-0 text-[22px] font-semibold text-[#111827]">Мини-календарь работ</h2>
            <p className="m-0 pt-1 text-[14px] leading-5 text-[#6b7280]">Компактная неделя: смены, ремонты и ближайшие плановые работы</p>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-md border border-transparent bg-[#f9fafb] px-3 py-2 text-[13px] text-[#374151] transition hover:border-[#d1d5db]"
            onClick={() => setRangePickerOpen((current) => !current)}
            type="button"
          >
            <CalendarDays size={15} />
            {isLoading ? 'Обновляем...' : rangeLabel}
          </button>
          {isRangePickerOpen ? (
            <div className="absolute right-0 top-12 z-20 w-[336px] rounded-lg border border-[#e5e7eb] bg-white p-3 shadow-[0_20px_44px_rgba(15,23,42,0.16)] max-[720px]:left-0 max-[720px]:right-auto max-[420px]:w-full">
              <div className="flex items-center justify-between gap-2">
                <button className="grid h-8 w-8 place-items-center rounded-md border border-[#e5e7eb] text-[#4b5563]" onClick={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1))} type="button">
                  <ChevronLeft size={16} />
                </button>
                <strong className="text-[14px] font-semibold capitalize text-[#111827]">{monthTitleFormatter.format(visibleMonth)}</strong>
                <button className="grid h-8 w-8 place-items-center rounded-md border border-[#e5e7eb] text-[#4b5563]" onClick={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1))} type="button">
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1">
                {weekDayLabels.map((day) => <span className="grid h-7 place-items-center text-[11px] text-[#9ca3af]" key={day}>{day}</span>)}
                {buildMonthDays(visibleMonth).map((date) => {
                  const dateValue = dateKeyFormatter.format(date)
                  const dateTime = startOfDay(date).getTime()
                  const isOutside = date.getMonth() !== visibleMonth.getMonth()
                  const isSelected = dateTime >= startOfDay(draftStart).getTime() && dateTime <= startOfDay(draftEnd).getTime()
                  const isRangeEdge = dateValue === dateKeyFormatter.format(draftStart) || dateValue === dateKeyFormatter.format(draftEnd)

                  return (
                    <button
                      className={[
                        'grid h-9 place-items-center rounded-md text-[12px] transition',
                        isOutside ? 'text-[#cbd5e1]' : 'text-[#111827]',
                        isSelected ? 'bg-[#eff6ff] text-[#1d4ed8]' : 'hover:bg-[#f3f4f6]',
                        isRangeEdge ? 'bg-[#111827] font-semibold text-white hover:bg-[#111827]' : '',
                      ].filter(Boolean).join(' ')}
                      key={date.toISOString()}
                      onClick={() => handleDraftDayClick(date)}
                      type="button"
                    >
                      {new Intl.DateTimeFormat('ru-RU', { day: '2-digit' }).format(date)}
                    </button>
                  )
                })}
              </div>
              <p className="m-0 pt-3 text-[12px] text-[#6b7280]">Период: {compactDateFormatter.format(draftStart)}-{dateKeyFormatter.format(draftEnd)}. Максимум 14 дней.</p>
              <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                <button className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[#d1d5db] bg-white px-3 text-[13px] font-medium text-[#374151]" onClick={applyCurrentWeek} type="button">
                  <CalendarDays size={14} />
                  Текущая неделя
                </button>
                <button className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[#111827] bg-[#111827] px-3 text-[13px] font-medium text-white" onClick={applyDraftRange} type="button">
                  <Check size={14} />
                  Выбрать
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
          {calendarDays.map((day) => {
            const dayRepairs = repairs.filter((repair) => repair.date === day.label)
            const isWorkDay = settings.workDays.includes(day.dayNumber)
            const isToday = day.label === dateKeyFormatter.format(new Date())

            return (
              <article className={`grid min-h-[220px] gap-3 rounded-lg border p-3 ${isToday ? 'border-[#111827]' : 'border-[#e5e7eb]'} bg-white`} key={day.isoDate}>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[14px] capitalize text-[#111827]">{day.weekday}</strong>
                    {isToday ? <span className="rounded-md bg-[#111827] px-2 py-0.5 text-[11px] font-semibold text-white">Сегодня</span> : null}
                  </div>
                  <p className="m-0 pt-1 text-[12px] text-[#6b7280]">{day.label}</p>
                </div>

                <div className={`rounded-md px-2 py-1.5 text-[12px] ${isWorkDay ? 'bg-[#f0fdf4] text-[#166534]' : 'bg-[#f9fafb] text-[#6b7280]'}`}>
                  Смена: {isWorkDay ? `${settings.shiftStart}-${settings.shiftEnd}` : 'выходной'}
                </div>

                <div className="grid gap-2">
                  {dayRepairs.length ? dayRepairs.slice(0, 3).map((repair) => (
                    <button className={`rounded-md border px-2 py-2 text-left text-[12px] transition hover:shadow-sm ${getRepairTone(repair.status)}`} key={repair.id} onClick={() => setDetailsRepair(repair)} type="button">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <Wrench size={12} />
                        {repair.equipment}
                      </div>
                      <p className="m-0 pt-1 opacity-80">{repair.time} • {repair.substation}</p>
                      <p className="m-0 pt-1 opacity-80">{getRepairStatusLabel(repair.status)}</p>
                    </button>
                  )) : (
                    <p className="m-0 rounded-md border border-dashed border-[#d1d5db] px-2 py-4 text-center text-[12px] text-[#9ca3af]">Работ нет</p>
                  )}
                  {dayRepairs.length > 3 ? <span className="text-[12px] text-[#6b7280]">Еще {dayRepairs.length - 3}</span> : null}
                </div>
              </article>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-5 max-[1040px]:grid-cols-1">
        <section className="rounded-lg border border-[#e5e7eb] bg-white p-5">
          <h2 className="m-0 text-[18px] font-semibold text-[#111827]">Что будет дальше</h2>
          <div className="mt-4 grid gap-3">
            {nextItems.length ? nextItems.map((repair) => (
              <button className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-[#f9fafb] px-3 py-3 text-left transition hover:bg-[#f3f4f6] max-[640px]:grid-cols-[40px_minmax(0,1fr)]" key={repair.id} onClick={() => setDetailsRepair(repair)} type="button">
                <span className="grid h-10 w-10 place-items-center rounded-md bg-white text-[#2563eb]"><Clock3 size={16} /></span>
                <div>
                  <strong className="block text-[14px] text-[#111827]">{repair.equipment} • {repair.repairType}</strong>
                  <span className="text-[13px] text-[#6b7280]">{repair.substation} • {repair.date} • {repair.time}</span>
                </div>
                <span className="rounded-md bg-white px-2 py-1 text-[12px] font-medium text-[#374151] max-[640px]:col-span-2">{repair.priority}</span>
              </button>
            )) : (
              <p className="m-0 rounded-md border border-dashed border-[#d1d5db] px-4 py-8 text-center text-[14px] text-[#6b7280]">Ближайших работ нет</p>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-[#e5e7eb] bg-white p-5">
          <h2 className="m-0 text-[18px] font-semibold text-[#111827]">Сводка недели</h2>
          <div className="mt-4 grid gap-3">
            <div className="rounded-md bg-[#f9fafb] p-3">
              <span className="text-[12px] text-[#6b7280]">Рабочих дней</span>
              <strong className="block pt-1 text-[24px] text-[#111827]">{settings.workDays.length}</strong>
            </div>
            <div className="rounded-md bg-[#f9fafb] p-3">
              <span className="text-[12px] text-[#6b7280]">Ремонтов в периоде</span>
              <strong className="block pt-1 text-[24px] text-[#111827]">{repairsInRange.length}</strong>
            </div>
            <div className="rounded-md bg-[#f9fafb] p-3">
              <span className="text-[12px] text-[#6b7280]">В работе</span>
              <strong className="block pt-1 text-[24px] text-[#111827]">{repairs.filter((repair) => repair.status === 'in-progress').length}</strong>
            </div>
          </div>
        </section>
      </div>

      <RepairDetailsModal
        commentTemplate={settings.repairsCommentTemplate}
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
