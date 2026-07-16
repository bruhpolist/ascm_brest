import { useState, type FormEvent } from 'react'
import { LockKeyhole, LogIn, User } from 'lucide-react'
import { useAuth } from '../model/use-auth'

type LoginFormProps = {
  onSuccess: () => void
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { login } = useAuth()
  const [credentials, setCredentials] = useState({
    login: 'dispatcher',
    password: 'dispatcher',
  })
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const isSuccess = login(credentials)

    if (!isSuccess) {
      setError('Введите логин и пароль')
      return
    }

    setError('')
    onSuccess()
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Логин</span>
        <div className="field__control">
          <User size={18} />
          <input
            value={credentials.login}
            onChange={(event) =>
              setCredentials((current) => ({ ...current, login: event.target.value }))
            }
            autoComplete="username"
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
        <LogIn size={18} />
        Войти
      </button>
    </form>
  )
}
