import { useState } from 'react'
import { ChevronDown, Radio } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { mqttRoutes, type AppRoute } from '../../../shared/config/routes'

function ScadaIcon() {
  return (
    <svg fill="none" height="14" viewBox="0 0 14 14" width="14" xmlns="http://www.w3.org/2000/svg">
      <path d="M10.5 2.33325H3.5C2.85567 2.33325 2.33333 2.85559 2.33333 3.49992V10.4999C2.33333 11.1443 2.85567 11.6666 3.5 11.6666H10.5C11.1443 11.6666 11.6667 11.1443 11.6667 10.4999V3.49992C11.6667 2.85559 11.1443 2.33325 10.5 2.33325Z" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M8.16667 5.25H5.83333C5.51117 5.25 5.25 5.51117 5.25 5.83333V8.16667C5.25 8.48883 5.51117 8.75 5.83333 8.75H8.16667C8.48883 8.75 8.75 8.48883 8.75 8.16667V5.83333C8.75 5.51117 8.48883 5.25 8.16667 5.25Z" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M8.75 1.16675V2.33341" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M8.75 11.6667V12.8334" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M1.16667 8.75H2.33333" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M1.16667 5.25H2.33333" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M11.6667 8.75H12.8333" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M11.6667 5.25H12.8333" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M5.25 1.16675V2.33341" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
      <path d="M5.25 11.6667V12.8334" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16667" />
    </svg>
  )
}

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
  const location = useLocation()
  // This sidebar belongs to the MQTT stand branch; other routes remain accessible by URL.
  const [mqttOpen, setMqttOpen] = useState(() => window.matchMedia('(min-width: 1121px)').matches)

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__brand-mark">
          <ScadaIcon />
        </div>
        <div>
          <strong>SCADA</strong>
          <span>Мониторинг</span>
        </div>
      </div>

      <nav className="sidebar__nav" aria-label="Основная навигация">
        <div className="sidebar__group">
          <button type="button" aria-expanded={mqttOpen} aria-controls="mqtt-sidebar-menu"
            className={`sidebar__group-trigger ${location.pathname.startsWith('/mqtt-telemetry') ? 'sidebar__group-trigger--active' : ''}`}
            onClick={() => setMqttOpen((open) => !open)}>
            <Radio className="sidebar__icon" size={16} /><span>Телеметрия MQTT</span>
            <ChevronDown size={16} className={`sidebar__group-arrow ${mqttOpen ? 'sidebar__group-arrow--open' : ''}`} />
          </button>
          <div id="mqtt-sidebar-menu" inert={!mqttOpen} className={`sidebar__group-content ${mqttOpen ? 'sidebar__group-content--open' : ''}`}>
            <div className="sidebar__group-inner">{mqttRoutes.map((item) => <RouteLink key={item.path} item={item} nested />)}</div>
          </div>
        </div>
      </nav>
    </aside>
  )
}
