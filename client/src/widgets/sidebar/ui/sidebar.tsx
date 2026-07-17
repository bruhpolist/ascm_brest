import { useState } from 'react'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { figmaAssets } from '../../../shared/config/figma-assets'
import { appRoutes } from '../../../shared/config/routes'

export function Sidebar() {
  const { user } = useAuth()
  const location = useLocation()
  const isAdmin = user?.position === 'Администратор'
  const regularRoutes = appRoutes.filter((route) => !('adminOnly' in route && route.adminOnly))
  const adminRoutes = appRoutes.filter((route) => 'adminOnly' in route && route.adminOnly)
  const hasActiveAdminRoute = adminRoutes.some((route) => location.pathname === route.path)
  const [isAdminGroupOpen, setAdminGroupOpen] = useState(hasActiveAdminRoute)

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__brand-mark">
          <img alt="" src={figmaAssets.sidebar.brand} />
        </div>
        <div>
          <strong>SCADA</strong>
          <span>Мониторинг</span>
        </div>
      </div>

      <nav className="sidebar__nav" aria-label="Основная навигация">
        {regularRoutes.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              isActive ? 'sidebar__link sidebar__link--active' : 'sidebar__link'
            }
          >
            <img
              alt=""
              className={item.path === '/' ? 'sidebar__icon sidebar__icon--home' : 'sidebar__icon'}
              src={item.icon}
            />
            <span>{item.label}</span>
          </NavLink>
        ))}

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
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      isActive
                        ? 'sidebar__link sidebar__link--nested sidebar__link--active'
                        : 'sidebar__link sidebar__link--nested'
                    }
                  >
                    <img alt="" className="sidebar__icon" src={item.icon} />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </nav>
    </aside>
  )
}
