import { Bell, CheckCheck, ExternalLink, LogOut, RadioTower, Settings } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { appRoutes } from '../../../shared/config/routes'

type HeaderNotification = {
  targetUrl?: string
  alarmId: string | null
  id: string
  message: string
  notificationType: string
  priority: string
  repairId: string | null
  status: string
  createdAt: string
  title: string
}

type NotificationsResponse = {
  items: HeaderNotification[]
  unreadCount: number
}

type NotificationTypeFilter = 'all' | 'alarms' | 'repairs' | 'devices' | 'system'
type NotificationStatusFilter = 'all' | 'unread' | 'read'

const notificationTypeFilters: Array<{ id: NotificationTypeFilter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'alarms', label: 'Аварии' },
  { id: 'repairs', label: 'Ремонты' },
  { id: 'devices', label: 'Устройства' },
  { id: 'system', label: 'Система' },
]

const notificationStatusFilters: Array<{ id: NotificationStatusFilter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'unread', label: 'Новые' },
  { id: 'read', label: 'Прочитанные' },
]

const notificationTypeLabels: Record<string, string> = {
  alarm_created: 'Новая авария',
  alarm_priority_changed: 'Приоритет аварии',
  alarm_updated: 'Авария',
  audit_device_action: 'Устройство',
  backup_failed: 'Резервное копирование',
  repair_assigned: 'Ремонт назначен',
  repair_comment: 'Комментарий',
  repair_status_changed: 'Статус ремонта',
  system: 'Система',
}

function matchesNotificationType(notification: HeaderNotification, filter: NotificationTypeFilter) {
  if (filter === 'all') return true
  if (filter === 'alarms') return notification.notificationType.startsWith('alarm')
  if (filter === 'repairs') return notification.notificationType.startsWith('repair')
  if (filter === 'devices') return notification.notificationType === 'audit_device_action'
  return notification.notificationType === 'backup_failed' || notification.notificationType === 'system'
}

function matchesNotificationStatus(notification: HeaderNotification, filter: NotificationStatusFilter) {
  return filter === 'all' || notification.status === filter
}

export function AppHeader() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const notificationsRef = useRef<HTMLDivElement | null>(null)
  const [isNotificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState<HeaderNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [readingIds, setReadingIds] = useState<Set<string>>(() => new Set())
  const [typeFilter, setTypeFilter] = useState<NotificationTypeFilter>('all')
  const [statusFilter, setStatusFilter] = useState<NotificationStatusFilter>('all')
  const [isSignalPending, setSignalPending] = useState(false)

  const fullName = useMemo(
    () => [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    [user],
  )
  const initials = `${user?.firstName?.charAt(0) ?? ''}${user?.lastName?.charAt(0) ?? ''}`
  const currentRoute = useMemo(() => {
    const matchedRoute = appRoutes.find((route) =>
      route.path === '/' ? location.pathname === '/' : location.pathname.startsWith(route.path),
    )

    return matchedRoute ?? appRoutes[0]
  }, [location.pathname])

  const loadNotifications = useCallback(() => {
    if (!user) {
      setNotifications([])
      setUnreadCount(0)
      return Promise.resolve()
    }

    const params = new URLSearchParams({
      limit: '30',
      status: statusFilter,
      type: typeFilter,
    })

    return apiFetch<NotificationsResponse>(`/profile/notifications?${params.toString()}`)
        .then((response) => {
          setNotifications(response.items)
          setUnreadCount(response.unreadCount)
        })
        .catch(() => undefined)
  }, [statusFilter, typeFilter, user])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadNotifications()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadNotifications])

  useEffect(() => connectRealtime((event) => {
    if (event.type !== 'notifications:new' || event.userId !== user?.id) return

    if (matchesNotificationType(event.notification, typeFilter) && matchesNotificationStatus(event.notification, statusFilter)) {
      setNotifications((current) => [
        event.notification,
        ...current.filter((notification) => notification.id !== event.notification.id),
      ].slice(0, 30))
    }
    setUnreadCount(event.unreadCount)
  }), [statusFilter, typeFilter, user?.id])

  useEffect(() => {
    if (!isNotificationsOpen) return undefined

    const handlePointerDown = (event: MouseEvent) => {
      if (!notificationsRef.current?.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [isNotificationsOpen])

  async function handleToggleNotifications() {
    setNotificationsOpen((current) => !current)
  }

  async function markAllNotificationsRead() {
    if (unreadCount <= 0) return

    setNotifications((currentNotifications) => (
      statusFilter === 'unread'
        ? []
        : currentNotifications.map((notification) => ({ ...notification, status: 'read' }))
    ))
    setUnreadCount(0)
    await apiFetch<{ unreadCount: number }>('/profile/notifications/read', { method: 'POST' }).catch(() => undefined)
  }

  const markNotificationRead = useCallback((notification: HeaderNotification) => {
    if (notification.status !== 'unread' || readingIds.has(notification.id)) return

    setReadingIds((currentIds) => new Set(currentIds).add(notification.id))
    setNotifications((currentNotifications) => (
      statusFilter === 'unread'
        ? currentNotifications.filter((currentNotification) => currentNotification.id !== notification.id)
        : currentNotifications.map((currentNotification) => (
          currentNotification.id === notification.id
            ? { ...currentNotification, status: 'read' }
            : currentNotification
        ))
    ))
    setUnreadCount((currentCount) => Math.max(0, currentCount - 1))

    void apiFetch<{ unreadCount: number }>(`/profile/notifications/${notification.id}/read`, { method: 'POST' })
      .then((response) => setUnreadCount(response.unreadCount))
      .catch(() => {
        setNotifications((currentNotifications) => (
          statusFilter === 'unread'
            ? [notification, ...currentNotifications.filter((currentNotification) => currentNotification.id !== notification.id)].slice(0, 30)
            : currentNotifications.map((currentNotification) => (
              currentNotification.id === notification.id
                ? { ...currentNotification, status: 'unread' }
                : currentNotification
            ))
        ))
        setUnreadCount((currentCount) => currentCount + 1)
      })
      .finally(() => {
        setReadingIds((currentIds) => {
          const nextIds = new Set(currentIds)
          nextIds.delete(notification.id)
          return nextIds
        })
      })
  }, [readingIds, statusFilter])

  function getNotificationTarget(notification: HeaderNotification) {
    if (notification.targetUrl?.startsWith('/mqtt-telemetry/devices/')) return notification.targetUrl
    if (notification.alarmId) return `/alarms?alarmId=${notification.alarmId}`
    if (notification.repairId) return `/statistics?tab=repairs&repairId=${notification.repairId}`
    if (notification.notificationType === 'audit_device_action') return '/logging'
    return '/profile'
  }

  function openNotificationTarget(notification: HeaderNotification) {
    markNotificationRead(notification)
    setNotificationsOpen(false)
    navigate(getNotificationTarget(notification))
  }

  function playAlarmSignal() {
    const AudioContextConstructor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

    if (!AudioContextConstructor) {
      return
    }

    const audioContext = new AudioContextConstructor()
    const gain = audioContext.createGain()
    gain.connect(audioContext.destination)
    gain.gain.setValueAtTime(0.0001, audioContext.currentTime)

    ;[0, 0.22, 0.44].forEach((offset) => {
      const oscillator = audioContext.createOscillator()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(880, audioContext.currentTime + offset)
      oscillator.connect(gain)
      gain.gain.exponentialRampToValueAtTime(0.18, audioContext.currentTime + offset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + offset + 0.16)
      oscillator.start(audioContext.currentTime + offset)
      oscillator.stop(audioContext.currentTime + offset + 0.18)
    })

    window.setTimeout(() => {
      void audioContext.close().catch(() => undefined)
    }, 900)
  }

  async function handleMockSignal() {
    if (isSignalPending) return

    setSignalPending(true)

    try {
      await apiFetch<{ id: string }>('/alarms/mock-signal', { method: 'POST' })
      playAlarmSignal()
      void loadNotifications()
      navigate('/alarms')
    } catch {
      playAlarmSignal()
    } finally {
      setSignalPending(false)
    }
  }

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="app-header">
      <div className="app-header__breadcrumbs" aria-label="Хлебные крошки">
        <img
          alt=""
          className={
            currentRoute.path === '/'
              ? 'app-header__breadcrumbs-icon app-header__breadcrumbs-icon--home'
              : 'app-header__breadcrumbs-icon'
          }
          src={currentRoute.icon}
        />
        <span className="app-header__breadcrumbs-separator">/</span>
        <span className="app-header__breadcrumbs-current">{currentRoute.label}</span>
      </div>

      <div className="app-header__controls">
        <button
          className="app-header__action app-header__action--signal"
          style={{ display: 'none' }}
          disabled={isSignalPending}
          onClick={handleMockSignal}
          type="button"
        >
          <RadioTower size={14} />
          <span>{isSignalPending ? 'Сигнал...' : 'Получить сигнал'}</span>
        </button>

        <div className="app-header__notifications" ref={notificationsRef}>
          <button
            aria-expanded={isNotificationsOpen}
            className="app-header__action app-header__action--notifications"
            onClick={handleToggleNotifications}
            type="button"
          >
            <Bell size={14} />
            <span>Уведомления</span>
            {unreadCount > 0 ? <span className="app-header__counter">{unreadCount > 9 ? '9+' : unreadCount}</span> : null}
          </button>

          {isNotificationsOpen ? (
            <div className="app-header__notifications-menu">
              <div className="app-header__notifications-head">
                <div>
                  <strong>Центр событий</strong>
                  <span>{unreadCount > 0 ? `Непрочитанные: ${unreadCount}` : 'Все события прочитаны'}</span>
                </div>
                <button className="app-header__notifications-settings" onClick={() => { setNotificationsOpen(false); navigate('/profile') }} type="button">
                  <Settings size={14} />
                  Настройки
                </button>
              </div>
              <div className="app-header__notifications-filters">
                <div>
                  {notificationTypeFilters.map((filter) => (
                    <button className={filter.id === typeFilter ? 'app-header__notifications-filter app-header__notifications-filter--active' : 'app-header__notifications-filter'} key={filter.id} onClick={() => setTypeFilter(filter.id)} type="button">
                      {filter.label}
                    </button>
                  ))}
                </div>
                <div>
                  {notificationStatusFilters.map((filter) => (
                    <button className={filter.id === statusFilter ? 'app-header__notifications-filter app-header__notifications-filter--active' : 'app-header__notifications-filter'} key={filter.id} onClick={() => setStatusFilter(filter.id)} type="button">
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="app-header__notifications-toolbar">
                <span>{notifications.length ? `${notifications.length} событий в выборке` : 'Нет событий'}</span>
                <button disabled={unreadCount === 0} onClick={markAllNotificationsRead} type="button">
                  <CheckCheck size={14} />
                  Прочитать все
                </button>
              </div>
              <div className="app-header__notifications-list">
                {notifications.length ? notifications.map((notification) => (
                  <article
                    className={`app-header__notification app-header__notification--${notification.status === 'unread' ? 'unread' : 'read'}`}
                    key={notification.id}
                    onFocus={() => markNotificationRead(notification)}
                    onMouseEnter={() => markNotificationRead(notification)}
                    tabIndex={0}
                  >
                    <div className="app-header__notification-top">
                      <strong>{notification.title}</strong>
                      <span>{notification.priority}</span>
                    </div>
                    <div className="app-header__notification-meta">
                      <span>{notificationTypeLabels[notification.notificationType] ?? 'Событие'}</span>
                      <span>{notification.status === 'unread' ? 'Не прочитано' : 'Прочитано'}</span>
                    </div>
                    <p>{notification.message}</p>
                    <div className="app-header__notification-bottom">
                      <time>{new Date(notification.createdAt).toLocaleString('ru-RU', { day: '2-digit', hour: '2-digit', minute: '2-digit', month: '2-digit' })}</time>
                      <button onClick={() => openNotificationTarget(notification)} type="button">
                        <ExternalLink size={13} />
                        Открыть
                      </button>
                    </div>
                  </article>
                )) : (
                  <div className="app-header__notifications-empty">Пока уведомлений нет</div>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="app-header__divider" />

        <button className="app-header__user" onClick={() => navigate('/profile')} type="button">
          <div className="app-header__avatar">
            {user?.avatarUrl ? <img alt="" src={user.avatarUrl} /> : initials}
          </div>
          <div className="app-header__user-copy">
            <strong>{fullName}</strong>
            <span>{user?.position}</span>
          </div>
        </button>

        <div className="app-header__divider" />

        <button className="app-header__logout" type="button" onClick={handleLogout} aria-label="Выход">
          <LogOut size={14} />
        </button>
      </div>
    </header>
  )
}
