import { Bell, MessageSquare, Siren, Wrench } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { CustomSelect } from '../../../shared/ui/custom-select'

type Notification = {
  id: string
  alarmId: string | null
  repairId: string | null
  title: string
  message: string
  createdAt: string
  status: string
  priority: string
  notificationType: string
}
type Response = { items: Notification[]; unreadCount: number }
export function ProfileSmartFeed() {
  const [data, setData] = useState<Response>({ items: [], unreadCount: 0 })
  const [type, setType] = useState('all')
  const [unread, setUnread] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const latestRequest = useRef(0)
  const load = useCallback(async () => {
    setLoading(true)
    const request = ++latestRequest.current
    try {
      const response = await apiFetch<Response>(
        `/profile/notifications?limit=50&type=${type}&status=${unread ? 'unread' : 'all'}`,
      )
      if (request === latestRequest.current) {
        setData(response)
        setError('')
      }
    } catch (e) {
      if (request === latestRequest.current)
        setError(
          e instanceof Error ? e.message : 'Не удалось загрузить события',
        )
    } finally {
      if (request === latestRequest.current) setLoading(false)
    }
  }, [type, unread])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])
  useEffect(
    () =>
      connectRealtime((e) => {
        if (e.type === 'notifications:new') void load()
      }),
    [load],
  )
  useEffect(() => {
    const onFocus = () => {
      void load()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [load])
  async function read(id?: string) {
    if (busy) return
    setBusy(id ?? 'all')
    setError('')
    try {
      await apiFetch(
        id
          ? `/profile/notifications/${encodeURIComponent(id)}/read`
          : '/profile/notifications/read',
        { method: 'POST' },
      )
      await load()
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Не удалось отметить событие прочитанным',
      )
    } finally {
      setBusy(null)
    }
  }
  return (
    <section className="pc-section">
      <header className="pc-list-toolbar">
        <div>
          <h2>Лента событий</h2>
          <p>
            Непрочитанных во всём аккаунте: {data.unreadCount}. Показаны
            последние 50 событий выбранного типа.
          </p>
        </div>
        <button
          type="button"
          className="pc-button"
          disabled={Boolean(busy) || !data.unreadCount || loading}
          onClick={() => {
            void read()
          }}
        >
          {busy === 'all' ? 'Сохраняем…' : 'Прочитать все уведомления'}
        </button>
      </header>
      <div className="pc-section-body">
        <div className="pc-list-toolbar">
          <CustomSelect
            label="Тип событий"
            value={type}
            onChange={setType}
            options={[
              { value: 'all', label: 'Все события' },
              { value: 'alarms', label: 'Аварии' },
              { value: 'repairs', label: 'Ремонты' },
              { value: 'devices', label: 'Устройства' },
              { value: 'system', label: 'Системные' },
            ]}
          />
          <label className="pc-inline-check">
            <input
              type="checkbox"
              checked={unread}
              onChange={(e) => setUnread(e.target.checked)}
            />
            Только непрочитанные
          </label>
        </div>
        {error ? (
          <div className="pc-error" role="alert">
            {error}
            <button
              className="pc-button"
              type="button"
              onClick={() => {
                void load()
              }}
            >
              Повторить загрузку
            </button>
          </div>
        ) : null}
        {loading ? (
          <p className="pc-notice" role="status">
            Обновляем события…
          </p>
        ) : null}
        {!loading && !error && !data.items.length ? (
          <div className="pc-empty">
            <Bell size={24} />
            <h3>Событий пока нет</h3>
            <p>
              {unread
                ? 'В выбранной категории нет непрочитанных уведомлений.'
                : 'Новые события появятся здесь автоматически.'}
            </p>
          </div>
        ) : null}
        <div className="pc-feed">
          {!loading && !error
            ? data.items.map((item) => {
                const Icon =
                  item.notificationType === 'repair_comment'
                    ? MessageSquare
                    : item.notificationType.startsWith('repair')
                      ? Wrench
                      : item.notificationType.startsWith('alarm')
                        ? Siren
                        : Bell
                const target = item.alarmId
                  ? `/alarms?alarmId=${encodeURIComponent(item.alarmId)}`
                  : item.repairId
                    ? `/statistics?tab=repairs&repairId=${encodeURIComponent(item.repairId)}`
                    : null
                return (
                  <article
                    key={item.id}
                    className={
                      item.status === 'unread'
                        ? 'pc-event pc-event-unread'
                        : 'pc-event'
                    }
                  >
                    <span className="pc-event-icon">
                      <Icon size={18} />
                    </span>
                    <div>
                      <div className="pc-event-heading">
                        <h3>{item.title}</h3>
                        {item.status === 'unread' ? (
                          <span className="pc-badge pc-badge-blue">
                            Не прочитано
                          </span>
                        ) : null}
                      </div>
                      <p>{item.message}</p>
                      <div className="pc-event-meta">
                        <time dateTime={item.createdAt}>
                          {new Intl.DateTimeFormat('ru-RU', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          }).format(new Date(item.createdAt))}
                        </time>
                        <span
                          className={
                            item.priority === 'Критичная'
                              ? 'pc-badge pc-badge-danger'
                              : 'pc-badge'
                          }
                        >
                          {item.priority}
                        </span>
                      </div>
                      <div className="pc-actions">
                        {target ? (
                          <Link className="pc-text-button" to={target}>
                            Открыть {item.alarmId ? 'аварию' : 'ремонт'}
                          </Link>
                        ) : null}
                        {item.status === 'unread' ? (
                          <button
                            type="button"
                            className="pc-text-button"
                            disabled={Boolean(busy)}
                            onClick={() => {
                              void read(item.id)
                            }}
                          >
                            {busy === item.id
                              ? 'Сохраняем…'
                              : 'Отметить прочитанным'}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                )
              })
            : null}
        </div>
      </div>
    </section>
  )
}
