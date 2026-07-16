import { Check, ChevronDown, ChevronRight, Copy, Pencil, Trash2 } from 'lucide-react'
import {
  accessModules,
  countRolePermissions,
  permissionActions,
  type AccessRole,
} from '../../../entities/role/model/roles'

type RoleCardProps = {
  isExpanded: boolean
  role: AccessRole
  onEdit: () => void
  onToggle: () => void
}

const colorClass = {
  blue: 'bg-[#4c8ef7]',
  amber: 'bg-[#f5aa27]',
  green: 'bg-[#34d399]',
  violet: 'bg-[#a78bfa]',
} as const

export function RoleCard({ isExpanded, role, onEdit, onToggle }: RoleCardProps) {
  const permissionsCount = countRolePermissions(role)

  return (
    <article className="overflow-hidden rounded-lg border border-[#e5e7eb] bg-white">
      <button
        className="grid min-h-[73px] w-full grid-cols-[10px_minmax(0,1fr)_16px] items-center gap-3 border-0 bg-white px-5 text-left"
        onClick={onToggle}
        type="button"
      >
        <span className={`h-2.5 w-2.5 rounded-full ${colorClass[role.color]}`} />

        <span className="min-w-0">
          <span className="flex items-center gap-2.5">
            <span className="text-[16px] font-semibold leading-[21px] text-[#111827]">{role.name}</span>
            <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[12px] leading-[17px] text-[#6b7280]">
              {role.usersCount} польз.
            </span>
            <span className="text-[12px] leading-[17px] text-[#6b7280]">
              {permissionsCount} прав доступа
            </span>
          </span>
          <span className="block pt-0.5 text-[14px] leading-5 text-[#6b7280]">{role.description}</span>
        </span>

        {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
      </button>

      <div className={isExpanded ? 'accordion-content accordion-content--open' : 'accordion-content'}>
        <div className="accordion-content__inner border-t border-[#e5e7eb] px-5 pb-4 pt-[17px]">
          <div className="overflow-x-auto">
            <div className="grid min-w-[1060px] grid-cols-[144px_repeat(10,88px)] items-center text-[12px] text-[#6b7280]">
              <div className="font-semibold uppercase tracking-[0.04em]">Модуль</div>
              {permissionActions.map((action) => (
                <div className="text-center" key={action.id}>
                  {action.label}
                </div>
              ))}
            </div>

            <div className="mt-4 min-w-[1060px] border-t border-[#e5e7eb]">
              {accessModules.map((module) => (
                <div
                  className="grid grid-cols-[144px_repeat(10,88px)] items-center border-b border-[#e5e7eb] py-[7px] text-[14px] leading-[18px]"
                  key={module}
                >
                  <div className="text-[#111827]">{module}</div>
                  {permissionActions.map((action) => {
                    const isAllowed = role.access[module]?.includes(action.id)
                    return (
                      <div className="grid h-[18px] place-items-center" key={action.id}>
                        {isAllowed ? (
                          <Check size={13} className="text-[#f5aa27]" />
                        ) : (
                          <span className="h-1 w-1 rounded-full bg-[#e5e7eb]" />
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#1f1f1f] bg-[#1f1f1f] px-3 text-[14px] font-medium text-white"
              onClick={onEdit}
              type="button"
            >
              <Pencil size={12} />
              Редактировать
            </button>
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#d1d5db] bg-[#eef0f3] px-3 text-[14px] font-medium text-[#4b5563]"
              type="button"
            >
              <Copy size={12} />
              Дублировать
            </button>
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#fecaca] bg-[#fee2e2] px-3 text-[14px] font-medium text-[#ef4444]"
              type="button"
            >
              <Trash2 size={12} />
              Удалить
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
