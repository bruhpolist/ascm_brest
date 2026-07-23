import { useState } from 'react'
import { ChevronDown, Layers3, ShieldCheck } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { appRoutes, type AppRoute } from '../../../shared/config/routes'
import brandIcon from '../../../assets/figma/sidebar/brand.svg'

function RouteLink({ item, nested = false }: { item: AppRoute; nested?: boolean }) {
  return (
    <NavLink
      key={item.path}
      to={item.path}
      end={item.path === '/'}
      className={({ isActive }) =>
        [
          'sidebar__link',
          nested ? 'sidebar__link--nested' : '',
          isActive ? 'sidebar__link--active' : '',
        ]
          .filter(Boolean)
          .join(' ')
      }
    >
      <img alt="" className="sidebar__icon" src={item.icon} />
      <span>{item.label}</span>
    </NavLink>
  )
}

export function Sidebar() {
  const { user } = useAuth()
  const location = useLocation()
  const isAdmin = user?.position === 'Администратор'
  const canViewAlarms = ['Администратор', 'Диспетчер', 'Инженер', 'Наблюдатель'].includes(user?.position ?? '')
  const visibleRoutes = appRoutes.filter((route) => !('hideInSidebar' in route && route.hideInSidebar))
  const regularRoutes = visibleRoutes
    .filter((route) => !('adminOnly' in route && route.adminOnly))
    .filter((route) => route.path !== '/alarms' || canViewAlarms)
    .filter((route) => route.path !== '/constructor' && route.path !== '/alarms')
  const additionalRoutes = visibleRoutes
    .filter((route) => route.path === '/constructor' || route.path === '/alarms')
    .filter((route) => route.path !== '/alarms' || canViewAlarms)
  const adminRoutes = visibleRoutes.filter((route) => 'adminOnly' in route && route.adminOnly)
  const hasActiveAdminRoute = adminRoutes.some((route) => location.pathname === route.path)
  const hasActiveAdditionalRoute = additionalRoutes.some((route) => location.pathname === route.path)
  const [isAdditionalGroupOpen, setAdditionalGroupOpen] = useState(hasActiveAdditionalRoute)
  const [isAdminGroupOpen, setAdminGroupOpen] = useState(hasActiveAdminRoute)

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__brand-mark">
          <img alt="" src={brandIcon} />
        </div>
        <div>
          <strong>SCADA</strong>
          <span>Мониторинг</span>
        </div>
      </div>

      <nav className="sidebar__nav" aria-label="Основная навигация">
        {regularRoutes.map((item) => (
          <RouteLink item={item} key={item.path} />
        ))}

        {additionalRoutes.length ? (
          <div className="sidebar__group">
            <button
              aria-expanded={isAdditionalGroupOpen}
              className={
                hasActiveAdditionalRoute
                  ? 'sidebar__group-trigger sidebar__group-trigger--active'
                  : 'sidebar__group-trigger'
              }
              onClick={() => setAdditionalGroupOpen((current) => !current)}
              type="button"
            >
              <Layers3 className="sidebar__icon" size={16} />
              <span>Дополнительно</span>
              <ChevronDown
                className={`sidebar__group-arrow ${isAdditionalGroupOpen ? 'sidebar__group-arrow--open' : ''}`}
                size={16}
              />
            </button>

            <div
              className={
                isAdditionalGroupOpen
                  ? 'sidebar__group-content sidebar__group-content--open'
                  : 'sidebar__group-content'
              }
            >
              <div className="sidebar__group-inner">
                {additionalRoutes.map((item) => (
                  <RouteLink item={item} key={item.path} nested />
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {isAdmin ? (
          <div className="sidebar__group">
            <button
              aria-expanded={isAdminGroupOpen}
              className={
                hasActiveAdminRoute
                  ? 'sidebar__group-trigger sidebar__group-trigger--active'
                  : 'sidebar__group-trigger'
              }
              onClick={() => setAdminGroupOpen((current) => !current)}
              type="button"
            >
              <ShieldCheck className="sidebar__icon" size={16} />
              <span>Админ-панель</span>
              <ChevronDown
                className={`sidebar__group-arrow ${isAdminGroupOpen ? 'sidebar__group-arrow--open' : ''}`}
                size={16}
              />
            </button>

            <div
              className={
                isAdminGroupOpen
                  ? 'sidebar__group-content sidebar__group-content--open'
                  : 'sidebar__group-content'
              }
            >
              <div className="sidebar__group-inner">
                {adminRoutes.map((item) => (
                  <RouteLink item={item} key={item.path} nested />
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </nav>
    </aside>
  )
}
