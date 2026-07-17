import { useState, type FormEvent } from 'react'
import { LockKeyhole, LogIn, Mail, User, UserPlus } from 'lucide-react'
import { useAuth } from '../model/use-auth'

type LoginFormProps = {
  onSuccess: () => void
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
  const [isSubmitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    const isSuccess =
      mode === 'login'
        ? await login({ login: credentials.login, password: credentials.password })
        : await register({
            fullName: credentials.fullName,
            email: credentials.login,
            password: credentials.password,
          })
    setSubmitting(false)

    if (!isSuccess) {
      setError(mode === 'login' ? 'Неверный email или пароль' : 'Не удалось зарегистрировать пользователя')
      return
    }

    setError('')
    onSuccess()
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
            type="password"
            onChange={(event) =>
              setCredentials((current) => ({ ...current, password: event.target.value }))
            }
            autoComplete="current-password"
          />
        </div>
      </label>

      {error ? <p className="login-form__error">{error}</p> : null}

      <button className="button button--primary" type="submit">
        {mode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}
        {isSubmitting ? 'Проверяем...' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
      </button>

      <button
        className="login-form__mode"
        onClick={() => {
          setError('')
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
