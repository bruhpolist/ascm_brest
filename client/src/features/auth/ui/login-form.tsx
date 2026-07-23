import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, LogIn, Mail, User, UserPlus } from 'lucide-react'
import { useAuth } from '../model/use-auth'

type LoginFormProps = {
  onSuccess: (path?: string) => void
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { login, register } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [credentials, setCredentials] = useState({
    fullName: '',
    login: 'petrova@scada.ru',
    password: 'dispatcher',
  })
  const [error, setError] = useState('')
  const [lockoutUntil, setLockoutUntil] = useState<string | null>(null)
  const [now, setNow] = useState(0)
  const [isSubmitting, setSubmitting] = useState(false)
  const [isPasswordVisible, setPasswordVisible] = useState(false)

  useEffect(() => {
    if (!lockoutUntil) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      const currentTime = Date.now()
      setNow(currentTime)

      if (new Date(lockoutUntil).getTime() <= currentTime) {
        setLockoutUntil(null)
      }
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [lockoutUntil])

  const lockoutRemaining = useMemo(() => {
    if (!lockoutUntil) {
      return null
    }

    const remainingMs = Math.max(0, new Date(lockoutUntil).getTime() - now)
    const totalSeconds = Math.ceil(remainingMs / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }, [lockoutUntil, now])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    const result =
      mode === 'login'
        ? await login({ login: credentials.login, password: credentials.password })
        : await register({
            fullName: credentials.fullName,
            email: credentials.login,
            password: credentials.password,
          })
    setSubmitting(false)

    if (!result.success) {
      const blockedUntil =
        'blockedUntil' in result && typeof result.blockedUntil === 'string'
          ? result.blockedUntil
          : null

      setError(result.message)
      setNow(Date.now())
      setLockoutUntil(blockedUntil)
      return
    }

    setError('')
    setLockoutUntil(null)
    onSuccess(mode === 'register' ? '/' : undefined)
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      {mode === 'register' ? (
        <label className="field">
          <span>ФИО</span>
          <div className="field__control">
            <User size={18} />
            <input
              value={credentials.fullName}
              onChange={(event) =>
                setCredentials((current) => ({ ...current, fullName: event.target.value }))
              }
              autoComplete="name"
              placeholder="Иванов Иван Иванович"
            />
          </div>
        </label>
      ) : null}

      <label className="field">
        <span>Email</span>
        <div className="field__control">
          <Mail size={18} />
          <input
            value={credentials.login}
            onChange={(event) =>
              setCredentials((current) => ({ ...current, login: event.target.value }))
            }
            autoComplete="username"
            type="email"
          />
        </div>
      </label>

      <label className="field">
        <span>Пароль</span>
        <div className="field__control">
          <LockKeyhole size={18} />
          <input
            value={credentials.password}
            type={isPasswordVisible ? 'text' : 'password'}
            onChange={(event) =>
              setCredentials((current) => ({ ...current, password: event.target.value }))
            }
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          />
          <button
            aria-label={isPasswordVisible ? 'Скрыть пароль' : 'Показать пароль'}
            className="field__visibility"
            onClick={() => setPasswordVisible((current) => !current)}
            type="button"
          >
            {isPasswordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </label>

      {error ? <p className="login-form__error">{error}</p> : null}

      {lockoutUntil && lockoutRemaining ? (
        <div className="login-lockout-timer" role="status">
          <span>До разблокировки</span>
          <strong>{lockoutRemaining}</strong>
        </div>
      ) : null}

      <button className="button button--primary" type="submit">
        {mode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}
        {isSubmitting ? 'Проверяем...' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
      </button>

      <button
        className="login-form__mode"
        onClick={() => {
          setError('')
          setLockoutUntil(null)
          setMode((currentMode) => {
            const nextMode = currentMode === 'login' ? 'register' : 'login'
            setCredentials((currentCredentials) => ({
              ...currentCredentials,
              password: nextMode === 'register' ? 'Dispatcher1!' : 'dispatcher',
            }))
            return nextMode
          })
        }}
        type="button"
      >
        {mode === 'login' ? 'Создать учетную запись' : 'Уже есть учетная запись'}
      </button>
    </form>
  )
}
