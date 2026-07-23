import { Eye, EyeOff, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type {
  SystemUser,
  SystemUserAccountStatus,
  SystemUserRole,
} from '../../../../widgets/users-table/model/users'
import { roleOptions as defaultRoleOptions } from '../../../../entities/role/model/roles'
import { useModalPresence } from '../../../../shared/lib/use-modal-presence'

type CreateUserModalProps = {
  isOpen: boolean
  user?: SystemUser | null
  roleOptions?: SystemUserRole[]
  onClose: () => void
  onSubmit?: (payload: UserFormPayload) => Promise<void>
}

export type UserFormPayload = {
  fullName: string
  email: string
  newPassword: string
  oldPassword: string
  password: string
  role: SystemUserRole
  status: SystemUserAccountStatus
}

const statuses: Array<{ value: SystemUserAccountStatus; label: string }> = [
  { value: 'active', label: 'Включен' },
  { value: 'inactive', label: 'Отключен' },
  { value: 'blocked', label: 'Заблокирован' },
]

export function CreateUserModal({ isOpen, roleOptions = defaultRoleOptions, user, onClose, onSubmit }: CreateUserModalProps) {
  const { isExiting, shouldRender } = useModalPresence(isOpen)
  const [error, setError] = useState('')
  const [isSubmitting, setSubmitting] = useState(false)
  const [isPasswordVisible, setPasswordVisible] = useState(false)

  if (!shouldRender) {
    return null
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    setError('')
    setSubmitting(true)

    try {
      await onSubmit?.({
        fullName: String(formData.get('fullName') ?? ''),
        email: String(formData.get('email') ?? ''),
        newPassword: String(formData.get('newPassword') ?? ''),
        oldPassword: String(formData.get('oldPassword') ?? ''),
        password: String(formData.get('password') ?? ''),
        role: String(formData.get('role') ?? roleOptions[0]) as SystemUserRole,
        status: String(formData.get('status') ?? statuses[0].value) as SystemUserAccountStatus,
      })
      onClose()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Не удалось сохранить пользователя')
    } finally {
      setSubmitting(false)
    }
  }

  const isEditMode = Boolean(user)

  return (
    <div
      className={isExiting ? 'modal-overlay modal-overlay--closing' : 'modal-overlay'}
      onMouseDown={onClose}
    >
      <section
        className={isExiting ? 'modal-panel modal-panel--closing w-full max-w-[520px]' : 'modal-panel w-full max-w-[520px]'}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-6 py-4">
          <div>
            <h2 className="m-0 text-[20px] font-semibold leading-6 text-[#111827]">
              {isEditMode ? 'Изменить пользователя' : 'Добавить пользователя'}
            </h2>
            <p className="m-0 pt-1 text-[14px] leading-5 text-[#6b7280]">
              {isEditMode ? 'Обновите поля учетной записи' : 'Заполните поля учетной записи'}
            </p>
          </div>
          <button
            aria-label="Закрыть"
            className="grid h-9 w-9 place-items-center rounded-md border-0 bg-transparent text-[#6b7280]"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <form className="grid gap-4 px-6 py-5" onSubmit={handleSubmit}>
          <UserField
            defaultValue={user?.fullName}
            label="ФИО"
            name="fullName"
            placeholder="Иванов Иван Иванович"
          />
          <UserField
            defaultValue={user?.email}
            label="Email"
            name="email"
            placeholder="user@scada.ru"
            type="email"
          />

          {isEditMode ? (
            <>
              <UserField
                defaultValue="Пароль скрыт: хранится в защищенном виде"
                label="Старый пароль"
                name="oldPassword"
                placeholder=""
                readOnly
              />
              <PasswordField
                isVisible={isPasswordVisible}
                label="Новый пароль"
                name="newPassword"
                onToggleVisibility={() => setPasswordVisible((current) => !current)}
                placeholder="Оставьте пустым, чтобы не менять"
              />
            </>
          ) : (
            <PasswordField
              isRequired
              isVisible={isPasswordVisible}
              label="Пароль"
              name="password"
              onToggleVisibility={() => setPasswordVisible((current) => !current)}
              placeholder="Введите пароль"
            />
          )}

          <label className="grid gap-1.5 text-[14px] font-medium leading-5 text-[#111827]">
            <span>Роль</span>
            <select
              className="h-10 rounded-md border border-[#e5e7eb] bg-white px-3 text-[14px] text-[#111827] outline-none"
              defaultValue={user?.role}
              name="role"
            >
              {roleOptions.map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-[14px] font-medium leading-5 text-[#111827]">
            <span>Состояние аккаунта</span>
            <select
              className="h-10 rounded-md border border-[#e5e7eb] bg-white px-3 text-[14px] text-[#111827] outline-none"
              defaultValue={user?.accountStatus}
              name="status"
            >
              {statuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>

          {error ? <p className="m-0 text-[13px] leading-5 text-[#ff5c58]">{error}</p> : null}

          <div className="mt-2 flex justify-end gap-3">
            <button
              className="h-10 rounded-md border border-[#e5e7eb] bg-white px-4 text-[14px] font-medium text-[#111827]"
              onClick={onClose}
              type="button"
            >
              Отмена
            </button>
            <button
              className="h-10 rounded-md border border-[#1f1f1f] bg-[#1f1f1f] px-4 text-[14px] font-medium text-white"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? 'Сохраняем...' : isEditMode ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

type PasswordFieldProps = {
  isRequired?: boolean
  isVisible: boolean
  label: string
  name: string
  onToggleVisibility: () => void
  placeholder: string
}

function PasswordField({
  isRequired = false,
  isVisible,
  label,
  name,
  onToggleVisibility,
  placeholder,
}: PasswordFieldProps) {
  return (
    <label className="grid gap-1.5 text-[14px] font-medium leading-5 text-[#111827]">
      <span>{label}</span>
      <div className="flex h-10 items-center gap-2 rounded-md border border-[#e5e7eb] bg-white px-3">
        <input
          className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-[#111827] outline-none placeholder:text-[#9ca3af]"
          name={name}
          placeholder={placeholder}
          required={isRequired}
          type={isVisible ? 'text' : 'password'}
        />
        <button
          aria-label={isVisible ? 'Скрыть пароль' : 'Показать пароль'}
          className="grid h-7 w-7 place-items-center rounded-md border-0 bg-transparent text-[#6b7280]"
          onClick={onToggleVisibility}
          type="button"
        >
          {isVisible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </label>
  )
}

type UserFieldProps = {
  defaultValue?: string
  label: string
  name: string
  placeholder: string
  readOnly?: boolean
  type?: string
}

function UserField({ defaultValue, label, name, placeholder, readOnly = false, type = 'text' }: UserFieldProps) {
  return (
    <label className="grid gap-1.5 text-[14px] font-medium leading-5 text-[#111827]">
      <span>{label}</span>
      <input
        className={`h-10 rounded-md border border-[#e5e7eb] px-3 text-[14px] outline-none placeholder:text-[#9ca3af] ${
          readOnly ? 'bg-[#f9fafb] text-[#6b7280]' : 'bg-white text-[#111827]'
        }`}
        defaultValue={defaultValue}
        name={name}
        placeholder={placeholder}
        readOnly={readOnly}
        type={type}
      />
    </label>
  )
}
