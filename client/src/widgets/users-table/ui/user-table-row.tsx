import { useRef, useState } from 'react'
import { FloatingMenu } from '../../../shared/ui/floating-menu'
import { Check, ChevronDown, Lock, MoreHorizontal, Trash2, Unlock } from 'lucide-react'
import {
  getUserInitials,
  userStatusLabels,
  type SystemUser,
  type SystemUserRole,
} from '../model/users'

type UserTableRowProps = {
  onBlockToggle?: () => void
  onDelete?: () => void
  onEdit?: () => void
  onRoleChange?: (role: SystemUserRole) => void
  roleOptions: SystemUserRole[]
  user: SystemUser
}

const avatarToneClass = {
  green: 'bg-[#d1fae5] text-[#34d399]',
  amber: 'bg-[#fef3c7] text-[#f5aa27]',
  violet: 'bg-[#f3e8ff] text-[#c084fc]',
  rose: 'bg-[#ffe4ec] text-[#fb7185]',
  cyan: 'bg-[#cffafe] text-[#22d3ee]',
  lime: 'bg-[#ecfccb] text-[#84cc16]',
  orange: 'bg-[#ffedd5] text-[#fb923c]',
  blue: 'bg-[#dbeafe] text-[#60a5fa]',
} as const

const statusToneClass = {
  active: 'text-[#34d399]',
  'inactive-2d': 'text-[#f5aa27]',
  'inactive-7d': 'text-[#6b7280]',
  blocked: 'text-[#ff5c58]',
  'temporarily-blocked': 'text-[#f59e0b]',
} as const

type RoleSelectProps = {
  onChange?: (role: SystemUserRole) => void
  options: SystemUserRole[]
  value: SystemUserRole
}

function RoleSelect({ onChange, options, value }: RoleSelectProps) {
  const [isOpen, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  return (
    <div className="relative mr-8" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="flex h-[30px] w-full items-center justify-between gap-2 rounded-md border border-transparent bg-[#eef0f3] px-2 text-left text-[14px] leading-[18px] text-[#6b7280] transition hover:border-[#d7dce3] hover:bg-white"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          className={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          size={15}
        />
      </button>

      <FloatingMenu open={isOpen} anchorRef={containerRef} onClose={() => setOpen(false)} className="rounded-lg border border-[#e5e7eb] bg-white p-1 shadow-lg" role="listbox" label="Роль пользователя">
        {options.map((option) => {
          const isSelected = option === value

          return (
            <button
              className={`flex h-9 w-full items-center justify-between rounded-md px-3 text-left text-[14px] leading-5 transition ${
                isSelected ? 'bg-[#f3f4f6] text-[#111827]' : 'text-[#4b5563] hover:bg-[#f8fafc]'
              }`}
              key={option}
              role="option" aria-selected={isSelected}
              onClick={() => {
                onChange?.(option)
                setOpen(false)
              }}
              type="button"
            >
              <span className="truncate">{option}</span>
              {isSelected ? <Check size={15} /> : null}
            </button>
          )
        })}
      </FloatingMenu>
    </div>
  )
}

type ActionsMenuProps = {
  isBlocked: boolean
  onBlockToggle?: () => void
  onDelete?: () => void
  userName: string
}

function ActionsMenu({ isBlocked, onBlockToggle, onDelete, userName }: ActionsMenuProps) {
  const [isOpen, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  return (
    <div className="relative justify-self-center" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-label={`Дополнительные действия: ${userName}`}
        className="grid h-8 w-9 place-items-center rounded-md border-0 bg-transparent text-[#4b5563] transition hover:bg-[#f3f4f6] hover:text-[#111827]"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <MoreHorizontal size={16} />
      </button>

      <FloatingMenu open={isOpen} anchorRef={containerRef} onClose={() => setOpen(false)} width={200} align="end" className="rounded-lg border border-[#e5e7eb] bg-white p-1 shadow-lg" role="menu" label={userName}>
        <button
          className="flex h-9 w-full items-center gap-2 rounded-md px-3 text-left text-[14px] leading-5 text-[#4b5563] transition hover:bg-[#f8fafc] hover:text-[#111827]"
          onClick={() => {
            onBlockToggle?.()
            setOpen(false)
          }}
          type="button"
        >
          {isBlocked ? <Unlock size={15} /> : <Lock size={15} />}
          {isBlocked ? 'Разблокировать' : 'Заблокировать'}
        </button>

        <button
          className="flex h-9 w-full items-center gap-2 rounded-md px-3 text-left text-[14px] leading-5 text-[#ff5c58] transition hover:bg-[#fff1f1]"
          onClick={() => {
            onDelete?.()
            setOpen(false)
          }}
          type="button"
        >
          <Trash2 size={15} />
          Удалить
        </button>
      </FloatingMenu>
    </div>
  )
}

export function UserTableRow({
  onBlockToggle,
  onDelete,
  onEdit,
  onRoleChange,
  roleOptions,
  user,
}: UserTableRowProps) {
  return (
    <div className="grid min-w-[1120px] grid-cols-[300px_270px_270px_270px_1fr_36px] items-center border-t border-[#e5e7eb] px-5 py-3">
      <div className="flex h-[37px] items-center gap-[10.5px]">
        <div
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold leading-[17px] ${avatarToneClass[user.avatarTone]}`}
        >
          {getUserInitials(user.fullName)}
        </div>

        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold leading-5 text-[#111827]">
            {user.fullName}
          </div>
          <div className="truncate text-[12px] leading-[17px] text-[#6b7280]">{user.email}</div>
        </div>
      </div>

      <RoleSelect onChange={onRoleChange} options={roleOptions} value={user.role} />

      <div
        className={`group relative flex w-fit items-center gap-[5px] text-[14px] leading-[18px] ${statusToneClass[user.status]}`}
        title={user.statusReason}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        <span>{user.statusLabel ?? userStatusLabels[user.status]}</span>
        {user.statusReason ? (
          <span className="pointer-events-none absolute left-0 top-7 z-40 w-[240px] rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-[12px] leading-4 text-[#4b5563] hidden shadow-[0_12px_32px_rgba(15,23,42,0.14)] transition group-hover:block">
            {user.statusReason}
          </span>
        ) : null}
      </div>

      <div className="text-[14px] leading-[18px] text-[#6b7280]">{user.lastLogin}</div>

      <button
        className="justify-self-center border-0 bg-transparent text-[14px] leading-[18px] text-[#2563eb]"
        onClick={onEdit}
        type="button"
      >
        Изменить
      </button>

      <ActionsMenu
        isBlocked={user.accountStatus === 'blocked' || user.status === 'temporarily-blocked'}
        onBlockToggle={onBlockToggle}
        onDelete={onDelete}
        userName={user.fullName}
      />
    </div>
  )
}
