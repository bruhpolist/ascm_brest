import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Activity } from 'lucide-react'
import { useAuth } from '../../../features/auth/model/use-auth'
import { LoginForm } from '../../../features/auth/ui/login-form'

export function LoginPage() {
  const { isAuthenticated, isAuthLoading, sessionNotice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/'

  if (isAuthLoading) {
    return null
  }

  if (isAuthenticated) {
    return <Navigate to={from} replace />
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-panel__brand">
          <span className="auth-panel__logo">
            <Activity size={28} />
          </span>
          <div>
            <p>АСЦМ Брест</p>
            <span>Автоматизированная система централизованного мониторинга</span>
          </div>
        </div>

        <div className="auth-panel__content">
          <h1>Вход в систему</h1>
          <p>Войдите под пользователем из базы данных или зарегистрируйте новую учетную запись.</p>
        </div>

        {sessionNotice ? (
          <div className="login-form__notice">
            {sessionNotice}
          </div>
        ) : null}

        <LoginForm onSuccess={(path) => navigate(path ?? from, { replace: true })} />
      </section>
    </main>
  )
}
