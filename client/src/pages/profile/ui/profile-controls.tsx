import type { ReactNode } from 'react'
import type { useProfileForm } from '../model/use-profile-form'

export function ProfileSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="pc-section">
      <header>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </header>
      <div className="pc-section-body">{children}</div>
    </section>
  )
}
export function ProfileToggle({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="pc-toggle">
      <span>
        <strong>{label}</strong>
        {description ? <small>{description}</small> : null}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
    </label>
  )
}
export function ProfileFormFooter<T extends object>({
  form,
}: {
  form: ReturnType<typeof useProfileForm<T>>
}) {
  return (
    <footer className="pc-form-footer">
      <div aria-live="polite">
        {form.message ? (
          <p
            className={form.message.error ? 'pc-error' : 'pc-success'}
            role={form.message.error ? 'alert' : 'status'}
          >
            {form.message.text}
          </p>
        ) : (
          <span>
            {form.dirty ? 'Есть несохранённые изменения' : 'Изменений нет'}
          </span>
        )}
      </div>
      <div className="pc-actions">
        <button
          type="button"
          className="pc-button"
          disabled={!form.dirty || form.saving}
          onClick={form.reset}
        >
          Отменить изменения
        </button>
        <button
          className="pc-button pc-button-primary"
          disabled={
            !form.dirty ||
            form.loading ||
            Boolean(form.loadError) ||
            form.saving
          }
          type="submit"
        >
          {form.saving ? 'Сохранение…' : 'Сохранить изменения'}
        </button>
      </div>
    </footer>
  )
}
export function ProfileLoadState({
  loading,
  error,
  retry,
}: {
  loading: boolean
  error: string
  retry: () => unknown
}) {
  if (loading)
    return (
      <p className="pc-notice" role="status">
        Загружаем настройки…
      </p>
    )
  if (error)
    return (
      <div className="pc-error" role="alert">
        {error}
        <button
          className="pc-button"
          type="button"
          onClick={() => {
            void retry()
          }}
        >
          Повторить загрузку
        </button>
      </div>
    )
  return null
}
