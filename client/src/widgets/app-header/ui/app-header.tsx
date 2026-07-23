import { Bell, LogOut } from 'lucide-react'
import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { appRoutes } from '../../../shared/config/routes'

export function AppHeader() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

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
        <button className="app-header__action app-header__action--notifications" type="button">
          <Bell size={14} />
          <span>Уведомления</span>
          <span className="app-header__counter">9</span>
        </button>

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
