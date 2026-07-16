import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Activity } from 'lucide-react'
import { useAuth } from '../../../features/auth/model/use-auth'
import { LoginForm } from '../../../features/auth/ui/login-form'

export function LoginPage() {
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/'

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
          <p>Используйте любые непустые логин и пароль. Для удобства поля уже заполнены.</p>
        </div>

        <LoginForm onSuccess={() => navigate(from, { replace: true })} />
      </section>
    </main>
  )
}
