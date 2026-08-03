import { Bell, LogOut } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { appRoutes } from '../../../shared/config/routes'

type HeaderNotification = {
  id: string
  title: string
  message: string
  priority: string
  status: string
  createdAt: string
}

type NotificationsResponse = {
  items: HeaderNotification[]
  unreadCount: number
}

export function AppHeader() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const notificationsRef = useRef<HTMLDivElement | null>(null)
  const [isNotificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState<HeaderNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)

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

  useEffect(() => {
    if (!user) {
      setNotifications([])
      setUnreadCount(0)
      return
    }

    apiFetch<NotificationsResponse>('/profile/notifications?limit=8')
      .then((response) => {
        setNotifications(response.items)
        setUnreadCount(response.unreadCount)
      })
      .catch(() => undefined)
  }, [user])

  useEffect(() => connectRealtime((event) => {
    if (event.type !== 'notifications:new' || event.userId !== user?.id) return

    setNotifications((current) => [
      event.notification,
      ...current.filter((notification) => notification.id !== event.notification.id),
    ].slice(0, 8))
    setUnreadCount(event.unreadCount)
  }), [user?.id])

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

    if (!isNotificationsOpen && unreadCount > 0) {
      setUnreadCount(0)
      setNotifications((current) => current.map((notification) => ({ ...notification, status: 'read' })))
      await apiFetch<{ unreadCount: number }>('/profile/notifications/read', { method: 'POST' }).catch(() => undefined)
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
                <strong>Уведомления</strong>
                <span>{notifications.length ? `${notifications.length} последних` : 'Нет новых событий'}</span>
              </div>
              <div className="app-header__notifications-list">
                {notifications.length ? notifications.map((notification) => (
                  <article
                    className={`app-header__notification app-header__notification--${notification.status === 'unread' ? 'unread' : 'read'}`}
                    key={notification.id}
                  >
                    <div className="app-header__notification-top">
                      <strong>{notification.title}</strong>
                      <span>{notification.priority}</span>
                    </div>
                    <p>{notification.message}</p>
                    <time>{new Date(notification.createdAt).toLocaleString('ru-RU', { day: '2-digit', hour: '2-digit', minute: '2-digit', month: '2-digit' })}</time>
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
