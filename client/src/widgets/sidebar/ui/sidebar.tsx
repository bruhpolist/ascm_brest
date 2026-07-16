import { NavLink } from 'react-router-dom'
import { figmaAssets } from '../../../shared/config/figma-assets'
import { appRoutes } from '../../../shared/config/routes'

export function Sidebar() {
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
        {appRoutes.map((item) => (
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
      </nav>
    </aside>
  )
}
