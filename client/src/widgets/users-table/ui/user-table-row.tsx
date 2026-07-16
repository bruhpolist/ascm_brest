import { MoreHorizontal } from 'lucide-react'
import {
  getUserInitials,
  userStatusLabels,
  type SystemUser,
} from '../model/users'

type UserTableRowProps = {
  onEdit?: () => void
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
} as const

export function UserTableRow({ onEdit, user }: UserTableRowProps) {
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

      <div className="mr-8 rounded bg-[#eef0f3] px-2 py-[3px] text-[14px] leading-[18px] text-[#6b7280]">
        {user.role}
      </div>

      <div className={`flex items-center gap-[5px] text-[14px] leading-[18px] ${statusToneClass[user.status]}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        <span>{userStatusLabels[user.status]}</span>
      </div>

      <div className="text-[14px] leading-[18px] text-[#6b7280]">{user.lastLogin}</div>

      <button
        className="justify-self-center border-0 bg-transparent text-[14px] leading-[18px] text-[#2563eb]"
        onClick={onEdit}
        type="button"
      >
        Изменить
      </button>

      <button
        className="grid h-4 w-9 place-items-center border-0 bg-transparent text-[#4b5563]"
        type="button"
        aria-label={`Дополнительные действия: ${user.fullName}`}
      >
        <MoreHorizontal size={16} />
      </button>
    </div>
  )
}
