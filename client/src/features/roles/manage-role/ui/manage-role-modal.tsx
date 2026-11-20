import { X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  accessModules,
  permissionActions,
  type AccessRole,
  type PermissionAction,
  type RoleAccess,
  type RoleName,
} from '../../../../entities/role/model/roles'
import { useModalPresence } from '../../../../shared/lib/use-modal-presence'

type RoleFormPayload = {
  name: RoleName
  description: string
  usersCount: number
  access: RoleAccess
}

type ManageRoleModalProps = {
  isOpen: boolean
  role?: AccessRole | null
  onClose: () => void
  onSubmit: (payload: RoleFormPayload) => void | Promise<void>
}

export function ManageRoleModal({ isOpen, role, onClose, onSubmit }: ManageRoleModalProps) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { isExiting, shouldRender } = useModalPresence(isOpen)

  if (!shouldRender) {
    return null
  }

  const isEditMode = Boolean(role)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const access: RoleAccess = {}

    accessModules.forEach((module) => {
      access[module] = formData.getAll(`access:${module}`) as PermissionAction[]
    })

    setError('')
    setSaving(true)
    try {
      await onSubmit({
        name: String(formData.get('name') ?? '').trim() as RoleName,
        description: String(formData.get('description') ?? ''),
        usersCount: Number(formData.get('usersCount') ?? 0),
        access,
      })
      onClose()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Не удалось сохранить роль')
    } finally {
      setSaving(false)
    }
  }

  return createPortal(
    <div className={isExiting ? 'modal-overlay modal-overlay--closing' : 'modal-overlay'} onMouseDown={onClose}>
      <section
        className={isExiting ? 'modal-panel modal-panel--closing max-h-[90vh] w-full max-w-[760px] overflow-hidden' : 'modal-panel max-h-[90vh] w-full max-w-[760px] overflow-hidden'}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-6 py-4">
          <div>
            <h2 className="m-0 text-[20px] font-semibold leading-6 text-[#111827]">
              {isEditMode ? 'Редактировать роль' : 'Создать роль'}
            </h2>
            <p className="m-0 pt-1 text-[14px] leading-5 text-[#6b7280]">
              Настройте описание и матрицу доступа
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

        <form className="max-h-[calc(90vh-89px)] overflow-y-auto px-6 py-5" onSubmit={handleSubmit}>
          <div className="grid gap-4">
            <label className="grid gap-1.5 text-[14px] font-medium leading-5 text-[#111827]">
              Название роли
              <input className="h-10 min-w-0 rounded-md border border-[#e5e7eb] px-3" defaultValue={role?.name ?? ''} name="name" placeholder="Например, Технолог" required maxLength={120} />
            </label>
            <RoleField
              defaultValue={role?.description}
              label="Описание"
              name="description"
              placeholder="Краткое описание доступа"
            />
            <RoleField
              defaultValue={String(role?.usersCount ?? 0)}
              label="Количество пользователей"
              name="usersCount"
              placeholder="0"
              type="number"
            />
          </div>

          <div className="mt-5 overflow-x-auto rounded-lg border border-[#e5e7eb]">
            <div className="grid min-w-[980px] grid-cols-[150px_repeat(10,82px)] items-center bg-[#f8fafc] px-3 py-3 text-[11px] font-medium text-[#6b7280]">
              <div>Модуль</div>
              {permissionActions.map((action) => (
                <div className="text-center" key={action.id}>
                  {action.label}
                </div>
              ))}
            </div>

            {accessModules.map((module) => (
              <div
                className="grid min-w-[980px] grid-cols-[150px_repeat(10,82px)] items-center border-t border-[#e5e7eb] px-3 py-2 text-[13px]"
                key={module}
              >
                <div className="text-[#111827]">{module}</div>
                {permissionActions.map((action) => {
                  const checked = role?.access[module]?.includes(action.id) ?? false
                  return (
                    <label className="grid place-items-center" key={action.id}>
                      <input
                        className="h-4 w-4 accent-[#4c8ef7]"
                        defaultChecked={checked}
                        name={`access:${module}`}
                        type="checkbox"
                        value={action.id}
                      />
                    </label>
                  )
                })}
              </div>
            ))}
          </div>

          {error ? <p role="alert" className="mt-4 text-red-600">{error}</p> : null}
          <div className="mt-5 flex justify-end gap-3">
            <button
              className="h-10 rounded-md border border-[#e5e7eb] bg-white px-4 text-[14px] font-medium text-[#111827]"
              onClick={onClose}
              type="button"
            >
              Отмена
            </button>
            <button
              className="h-10 rounded-md border border-[#1f1f1f] bg-[#1f1f1f] px-4 text-[14px] font-medium text-white"
              disabled={saving} type="submit"
            >
              {isEditMode ? 'Сохранить' : 'Создать'}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  )
}

type RoleFieldProps = {
  defaultValue?: string
  label: string
  name: string
  placeholder: string
  type?: string
}

function RoleField({ defaultValue, label, name, placeholder, type = 'text' }: RoleFieldProps) {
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
