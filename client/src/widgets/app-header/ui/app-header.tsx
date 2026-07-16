import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../features/auth/model/use-auth'
import { figmaAssets } from '../../../shared/config/figma-assets'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
})

export function AppHeader() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60000)
    return () => window.clearInterval(intervalId)
  }, [])

  const fullName = useMemo(
    () => [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    [user],
  )

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="app-header">
      <div className="app-header__user">
        <div className="app-header__avatar">{user?.firstName.charAt(0) + user?.lastName.charAt(0)}</div>
        <div className="app-header__user-copy">
          <strong>{fullName}</strong>
          <span>{user?.position}</span>
        </div>
      </div>

      <div className="app-header__controls">
        <div className="app-header__chip">
          <img alt="" className="app-header__chip-icon" src={figmaAssets.header.calendarClock} />
          <span>{dateFormatter.format(now)}</span>
          <img alt="" className="app-header__chip-dot" src={figmaAssets.header.dot} />
          <span className="app-header__chip-time">{timeFormatter.format(now)}</span>
        </div>

        <div className="app-header__divider" />

        <button className="app-header__action app-header__action--notifications" type="button">
          <img alt="" src={figmaAssets.header.notifications} />
          <span>Уведомления</span>
          <span className="app-header__counter">9</span>
        </button>

        <button className="app-header__action" type="button" onClick={handleLogout}>
          <img alt="" src={figmaAssets.header.logout} />
          <span>Выход</span>
        </button>
      </div>
    </header>
  )
}
