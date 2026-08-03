import { CalendarDays, Clock3, Wrench } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { defaultWorkspaceSettings, getWorkspaceSettings, type WorkspaceSettings } from '../../../shared/api/profile-settings'

type RepairTask = {
  date: string
  equipment: string
  id: string
  priority: string
  repairType: string
  status: 'planned' | 'in-progress' | 'completed'
  substation: string
  time: string
}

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

function getMonday(date: Date) {
  const nextDate = new Date(date)
  const day = nextDate.getDay() === 0 ? 7 : nextDate.getDay()
  nextDate.setHours(0, 0, 0, 0)
  nextDate.setDate(nextDate.getDate() - day + 1)
  return nextDate
}

function getWeekDays() {
  const monday = getMonday(new Date())
  return Array.from({ length: 7 }, (_, index): CalendarDay => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    return {
      date,
      dayNumber: date.getDay() === 0 ? 7 : date.getDay(),
      isoDate: date.toISOString(),
      label: dateKeyFormatter.format(date),
      weekday: new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date),
    }
  })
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

  const loadCalendar = useCallback(() => {
    setLoading(true)
    return Promise.all([
      apiFetch<RepairTask[]>('/profile/repairs').catch(() => []),
      getWorkspaceSettings().catch(() => defaultWorkspaceSettings),
    ])
      .then(([repairItems, workspaceSettings]) => {
        setRepairs(repairItems)
        setSettings(workspaceSettings)
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    void loadCalendar()
  }, [loadCalendar])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'repairs:changed') {
      void loadCalendar()
    }
  }), [loadCalendar])

  const weekDays = useMemo(getWeekDays, [])
  const nextItems = useMemo(() => (
    repairs
      .filter((repair) => repair.status !== 'completed' && getRepairDateTime(repair).getTime() >= Date.now())
      .sort((left, right) => getRepairDateTime(left).getTime() - getRepairDateTime(right).getTime())
      .slice(0, 6)
  ), [repairs])

  return (
    <section className="grid gap-5">
      <div className="rounded-lg border border-[#e5e7eb] bg-white p-5">
        <div className="flex items-start justify-between gap-4 max-[720px]:flex-col">
          <div>
            <h2 className="m-0 text-[22px] font-semibold text-[#111827]">Мини-календарь работ</h2>
            <p className="m-0 pt-1 text-[14px] leading-5 text-[#6b7280]">Компактная неделя: смены, ремонты и ближайшие плановые работы</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-md bg-[#f9fafb] px-3 py-2 text-[13px] text-[#374151]">
            <CalendarDays size={15} />
            {isLoading ? 'Обновляем...' : 'Текущая неделя'}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-3 max-[980px]:grid-cols-2 max-[560px]:grid-cols-1">
          {weekDays.map((day) => {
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
                    <div className={`rounded-md border px-2 py-2 text-[12px] ${getRepairTone(repair.status)}`} key={repair.id}>
                      <div className="flex items-center gap-1.5 font-semibold">
                        <Wrench size={12} />
                        {repair.equipment}
                      </div>
                      <p className="m-0 pt-1 opacity-80">{repair.time} • {repair.substation}</p>
                      <p className="m-0 pt-1 opacity-80">{getRepairStatusLabel(repair.status)}</p>
                    </div>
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
              <article className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-[#f9fafb] px-3 py-3 max-[640px]:grid-cols-[40px_minmax(0,1fr)]" key={repair.id}>
                <span className="grid h-10 w-10 place-items-center rounded-md bg-white text-[#2563eb]"><Clock3 size={16} /></span>
                <div>
                  <strong className="block text-[14px] text-[#111827]">{repair.equipment} • {repair.repairType}</strong>
                  <span className="text-[13px] text-[#6b7280]">{repair.substation} • {repair.date} • {repair.time}</span>
                </div>
                <span className="rounded-md bg-white px-2 py-1 text-[12px] font-medium text-[#374151] max-[640px]:col-span-2">{repair.priority}</span>
              </article>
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
              <span className="text-[12px] text-[#6b7280]">Ремонтов на неделе</span>
              <strong className="block pt-1 text-[24px] text-[#111827]">{repairs.filter((repair) => weekDays.some((day) => day.label === repair.date)).length}</strong>
            </div>
            <div className="rounded-md bg-[#f9fafb] p-3">
              <span className="text-[12px] text-[#6b7280]">В работе</span>
              <strong className="block pt-1 text-[24px] text-[#111827]">{repairs.filter((repair) => repair.status === 'in-progress').length}</strong>
            </div>
          </div>
        </section>
      </div>
    </section>
  )
}
