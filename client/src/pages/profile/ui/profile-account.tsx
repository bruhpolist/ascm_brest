import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Camera } from 'lucide-react'
import {
  accessModules,
  permissionActions,
  type AccessModule,
  type PermissionAction,
} from '../../../entities/role/model/roles'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch } from '../../../shared/api/http'
import { ProfileLoadState, ProfileSection } from './profile-controls'
import { ProfileAvatar } from './profile-avatar'

type Account = {
  fullName: string
  email: string
  avatarUrl: string | null
  roleName: string
  roleDescription: string
  permissions: Partial<Record<AccessModule, PermissionAction[]>> & {
    all?: boolean
  }
}
export function ProfileAccount() {
  const { user } = useAuth()
  const [account, setAccount] = useState<Account | null>(null)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<string | null>(null)
  const [crop, setCrop] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [password, setPassword] = useState({
    current: '',
    next: '',
    confirm: '',
  })
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const data = await apiFetch<Account>('/profile')
      setAccount(data)
      setName(data.fullName)
      setAvatar(data.avatarUrl)
    } catch (e) {
      setLoadError(
        e instanceof Error ? e.message : 'Не удалось загрузить профиль',
      )
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])
  const dirty = Boolean(
    account && (name !== account.fullName || avatar !== account.avatarUrl),
  )
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  async function save(e: FormEvent) {
    e.preventDefault()
    if (!account || saving) return
    setSaving(true)
    setMessage('')
    setError('')
    try {
      const result = await apiFetch<{
        user: { firstName: string; lastName: string; avatarUrl: string | null }
      }>('/profile', {
        method: 'PATCH',
        json: { fullName: name.trim(), avatarUrl: avatar },
      })
      const fullName = [result.user.firstName, result.user.lastName]
        .filter(Boolean)
        .join(' ')
      setName(fullName)
      setAccount({ ...account, fullName, avatarUrl: result.user.avatarUrl })
      setAvatar(result.user.avatarUrl)
      setMessage('Профиль сохранён')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить профиль')
    } finally {
      setSaving(false)
    }
  }
  async function changePassword(e: FormEvent) {
    e.preventDefault()
    if (passwordBusy) return
    setPasswordError('')
    setPasswordMessage('')
    if (password.next !== password.confirm) {
      setPasswordError('Новый пароль и подтверждение не совпадают')
      return
    }
    if (password.next === password.current) {
      setPasswordError('Новый пароль должен отличаться от текущего')
      return
    }
    setPasswordBusy(true)
    try {
      await apiFetch('/profile/password', {
        method: 'PATCH',
        json: { currentPassword: password.current, newPassword: password.next },
      })
      setPassword({ current: '', next: '', confirm: '' })
      setPasswordMessage('Пароль изменён')
    } catch (e) {
      setPasswordError(
        e instanceof Error ? e.message : 'Не удалось изменить пароль',
      )
    } finally {
      setPasswordBusy(false)
    }
  }
  return (
    <div className="pc-stack">
      <ProfileLoadState loading={loading} error={loadError} retry={load} />
      <ProfileSection
        title="Личные данные"
        description="Имя и фотографию увидят коллеги в комментариях и назначениях."
      >
        <form onSubmit={save}>
          <fieldset
            disabled={loading || Boolean(loadError) || saving}
            className="pc-stack"
          >
            <div className="pc-photo-row">
              <div className="pc-photo">
                {avatar ? (
                  <img src={avatar} alt="Ваша фотография" />
                ) : (
                  (name || user?.firstName || '')
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((v) => v[0])
                    .join('')
                )}
              </div>
              <div>
                <label className="pc-button pc-upload">
                  <Camera size={16} />
                  Изменить фотографию
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      if (
                        !['image/png', 'image/jpeg', 'image/webp'].includes(
                          file.type,
                        ) ||
                        file.size > 2 * 1024 * 1024
                      ) {
                        setError('Выберите PNG, JPEG или WebP размером до 2 МБ')
                        return
                      }
                      setCrop(URL.createObjectURL(file))
                      setError('')
                    }}
                  />
                </label>
                <p className="pc-muted">PNG, JPEG или WebP, до 2 МБ.</p>
                {avatar ? (
                  <button
                    type="button"
                    className="pc-text-button"
                    onClick={() => setAvatar(null)}
                  >
                    Удалить фотографию
                  </button>
                ) : null}
              </div>
            </div>
            <div className="pc-fields">
              <label className="pc-field">
                Имя и фамилия
                <input
                  autoComplete="name"
                  required
                  maxLength={200}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    setMessage('')
                  }}
                />
              </label>
              <label className="pc-field">
                Электронная почта
                <input readOnly value={account?.email ?? user?.email ?? ''} />
                <small>Для изменения адреса обратитесь к администратору.</small>
              </label>
            </div>
            <div className="pc-actions">
              <button
                type="submit"
                className="pc-button pc-button-primary"
                disabled={!dirty || !name.trim()}
              >
                {saving ? 'Сохранение…' : 'Сохранить профиль'}
              </button>
              {dirty ? (
                <button
                  type="button"
                  className="pc-button"
                  onClick={() => {
                    setName(account!.fullName)
                    setAvatar(account!.avatarUrl)
                    setError('')
                    setMessage('')
                  }}
                >
                  Отменить изменения
                </button>
              ) : null}
            </div>
          </fieldset>
          {error ? (
            <p role="alert" className="pc-error">
              {error}
            </p>
          ) : null}
          {message ? (
            <p role="status" className="pc-success">
              {message}
            </p>
          ) : null}
        </form>
      </ProfileSection>
      <ProfileSection
        title="Пароль и вход"
        description="Используйте отдельный пароль для рабочего аккаунта. Требования безопасности проверяются при сохранении."
      >
        <form onSubmit={changePassword}>
          <fieldset
            disabled={passwordBusy || loading || Boolean(loadError)}
            className="pc-stack"
          >
            <div className="pc-fields">
              <label className="pc-field">
                Текущий пароль
                <input
                  required
                  autoComplete="current-password"
                  type="password"
                  value={password.current}
                  onChange={(e) =>
                    setPassword({ ...password, current: e.target.value })
                  }
                />
              </label>
              <label className="pc-field">
                Новый пароль
                <input
                  required
                  autoComplete="new-password"
                  type="password"
                  value={password.next}
                  onChange={(e) =>
                    setPassword({ ...password, next: e.target.value })
                  }
                />
              </label>
              <label className="pc-field">
                Повторите новый пароль
                <input
                  required
                  autoComplete="new-password"
                  type="password"
                  value={password.confirm}
                  onChange={(e) =>
                    setPassword({ ...password, confirm: e.target.value })
                  }
                />
              </label>
            </div>
            <div>
              <button className="pc-button" type="submit">
                {passwordBusy ? 'Изменение…' : 'Изменить пароль'}
              </button>
            </div>
          </fieldset>
          {passwordError ? (
            <p role="alert" className="pc-error">
              {passwordError}
            </p>
          ) : null}
          {passwordMessage ? (
            <p role="status" className="pc-success">
              {passwordMessage}
            </p>
          ) : null}
        </form>
      </ProfileSection>
      <ProfileSection
        title="Роль и доступ"
        description="Права назначает администратор. Здесь можно посмотреть, какие действия вам доступны."
      >
        <div>
          <strong>{account?.roleName ?? user?.position}</strong>
          <p className="pc-muted">{account?.roleDescription}</p>
        </div>
        {account ? (
          <details className="pc-details">
            <summary>Доступные действия по разделам</summary>
            <dl className="pc-permissions">
              {accessModules.map((module) => {
                const allowed = account.permissions.all
                  ? permissionActions.map((a) => a.id)
                  : (account.permissions[module] ?? [])
                return (
                  <div key={module}>
                    <dt>{module}</dt>
                    <dd>
                      {allowed.length
                        ? permissionActions
                            .filter((a) => allowed.includes(a.id))
                            .map((a) => a.label)
                            .join(', ')
                        : 'Нет доступа'}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </details>
        ) : null}
      </ProfileSection>
      {crop ? (
        <ProfileAvatar
          url={crop}
          onApply={setAvatar}
          onClose={() => setCrop(null)}
          onError={() =>
            setError('Не удалось прочитать изображение. Выберите другой файл.')
          }
        />
      ) : null}
    </div>
  )
}
