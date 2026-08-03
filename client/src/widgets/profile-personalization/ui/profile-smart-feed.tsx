import { Bell, CircleCheck, MessageSquare, Siren, Wrench, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch, connectRealtime } from '../../../shared/api/http'

type FeedNotification = {
  alarmId: string | null
  createdAt: string
  id: string
  message: string
  notificationType: string
  priority: string
  repairId: string | null
  status: string
  title: string
}

type NotificationsResponse = {
  items: FeedNotification[]
  unreadCount: number
}

const typeLabels: Record<string, string> = {
  alarm_created: 'Новая авария',
  alarm_priority_changed: 'Приоритет аварии',
  alarm_updated: 'История аварии',
  audit_device_action: 'Устройство',
  repair_assigned: 'Ремонт назначен',
  repair_comment: 'Комментарий',
  repair_status_changed: 'Статус ремонта',
  system: 'Система',
}

function getFeedIcon(type: string) {
  if (type.startsWith('alarm')) return Siren
  if (type.startsWith('repair')) return Wrench
  if (type === 'repair_comment') return MessageSquare
  if (type === 'audit_device_action') return Zap
  return Bell
}

function getPriorityTone(priority: string) {
  if (priority === 'Критичная') return 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
  if (priority === 'Высокая') return 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]'
  if (priority === 'Средняя') return 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]'
  return 'border-[#e5e7eb] bg-[#f9fafb] text-[#374151]'
}

function formatFeedTime(value: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
  }).format(new Date(value))
}

export function ProfileSmartFeed() {
  const [items, setItems] = useState<FeedNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [activeFilter, setActiveFilter] = useState<'all' | 'alarms' | 'repairs'>('all')
  const [isLoading, setLoading] = useState(true)

  const loadFeed = useCallback(() => {
    setLoading(true)
    return apiFetch<NotificationsResponse>('/profile/notifications?limit=30')
      .then((response) => {
        setItems(response.items)
        setUnreadCount(response.unreadCount)
      })
      .catch(() => undefined)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    void loadFeed()
  }, [loadFeed])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'notifications:new') {
      setItems((current) => [event.notification, ...current.filter((item) => item.id !== event.notification.id)].slice(0, 30))
      setUnreadCount(event.unreadCount)
    }
  }), [])

  const filteredItems = useMemo(() => items.filter((item) => {
    if (activeFilter === 'alarms') return item.notificationType.startsWith('alarm')
    if (activeFilter === 'repairs') return item.notificationType.startsWith('repair')
    return true
  }), [activeFilter, items])

  const filterTabs = [
    { id: 'all', label: 'Все события' },
    { id: 'alarms', label: 'Аварии' },
    { id: 'repairs', label: 'Ремонты' },
  ] as const

  return (
    <section className="grid gap-5">
      <div className="rounded-lg border border-[#e5e7eb] bg-white p-5">
        <div className="flex items-start justify-between gap-4 max-[720px]:flex-col">
          <div>
            <h2 className="m-0 text-[22px] font-semibold text-[#111827]">Умная лента</h2>
            <p className="m-0 pt-1 text-[14px] leading-5 text-[#6b7280]">Персональная хронология событий, которые относятся к пользователю</p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-md bg-[#f9fafb] px-3 py-2 text-[13px] text-[#374151]">
            <CircleCheck size={15} />
            Непрочитанные: {unreadCount}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-b border-[#e5e7eb] pb-3">
          {filterTabs.map((tab) => (
            <button
              className={`inline-flex h-9 items-center rounded-md border px-3 text-[13px] font-medium ${
                activeFilter === tab.id ? 'border-[#111827] bg-[#111827] text-white' : 'border-[#d1d5db] bg-white text-[#374151]'
              }`}
              key={tab.id}
              onClick={() => setActiveFilter(tab.id)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-3">
          {isLoading ? <p className="m-0 text-[14px] text-[#6b7280]">Загружаем ленту...</p> : null}
          {!isLoading && filteredItems.length === 0 ? (
            <p className="m-0 rounded-md border border-dashed border-[#d1d5db] px-4 py-8 text-center text-[14px] text-[#6b7280]">Событий по выбранному фильтру пока нет</p>
          ) : null}
          {filteredItems.map((item) => {
            const Icon = getFeedIcon(item.notificationType)
            return (
              <article className={`grid grid-cols-[40px_minmax(0,1fr)] gap-3 rounded-lg border p-4 ${getPriorityTone(item.priority)}`} key={item.id}>
                <span className="grid h-10 w-10 place-items-center rounded-md bg-white/80">
                  <Icon size={17} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[14px] text-[#111827]">{item.title}</strong>
                    <span className="rounded-md bg-white/70 px-2 py-0.5 text-[11px] font-semibold">{typeLabels[item.notificationType] ?? 'Событие'}</span>
                    <time className="text-[12px] text-[#6b7280]">{formatFeedTime(item.createdAt)}</time>
                  </div>
                  <p className="m-0 pt-1 text-[13px] leading-5 text-[#374151]">{item.message}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[12px] text-[#6b7280]">
                    <span>Приоритет: {item.priority}</span>
                    {item.alarmId ? <span>Авария: {item.alarmId.slice(0, 8)}</span> : null}
                    {item.repairId ? <span>Ремонт: {item.repairId.slice(0, 8)}</span> : null}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
