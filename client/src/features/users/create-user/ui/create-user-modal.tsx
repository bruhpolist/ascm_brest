import { X } from 'lucide-react'
import type { FormEvent } from 'react'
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
  onSubmit?: (payload: UserFormPayload) => void
}

export type UserFormPayload = {
  fullName: string
  email: string
  role: SystemUserRole
  status: SystemUserAccountStatus
  lastLogin: string
}

const statuses: Array<{ value: SystemUserAccountStatus; label: string }> = [
  { value: 'active', label: 'Включен' },
  { value: 'inactive', label: 'Отключен' },
  { value: 'blocked', label: 'Заблокирован' },
]

export function CreateUserModal({ isOpen, roleOptions = defaultRoleOptions, user, onClose, onSubmit }: CreateUserModalProps) {
  const { isExiting, shouldRender } = useModalPresence(isOpen)

  if (!shouldRender) {
    return null
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    onSubmit?.({
      fullName: String(formData.get('fullName') ?? ''),
      email: String(formData.get('email') ?? ''),
      role: String(formData.get('role') ?? roleOptions[0]) as SystemUserRole,
      status: String(formData.get('status') ?? statuses[0].value) as SystemUserAccountStatus,
      lastLogin: String(formData.get('lastLogin') ?? ''),
    })
    onClose()
  }

  const isEditMode = Boolean(user)

  return (
    <div className={isExiting ? 'modal-overlay modal-overlay--closing' : 'modal-overlay'}>
      <section className={isExiting ? 'modal-panel modal-panel--closing w-full max-w-[520px]' : 'modal-panel w-full max-w-[520px]'}>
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

          <UserField
            defaultValue={user?.lastLogin}
            label="Последний вход"
            name="lastLogin"
            placeholder="27.02.2026 10:00"
          />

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
              type="submit"
            >
              {isEditMode ? 'Сохранить' : 'Добавить'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

type UserFieldProps = {
  defaultValue?: string
  label: string
  name: string
  placeholder: string
  type?: string
}

function UserField({ defaultValue, label, name, placeholder, type = 'text' }: UserFieldProps) {
  return (
    <label className="grid gap-1.5 text-[14px] font-medium leading-5 text-[#111827]">
      <span>{label}</span>
      <input
        className="h-10 rounded-md border border-[#e5e7eb] bg-white px-3 text-[14px] text-[#111827] outline-none placeholder:text-[#9ca3af]"
        defaultValue={defaultValue}
        name={name}
        placeholder={placeholder}
        type={type}
      />
    </label>
  )
}
