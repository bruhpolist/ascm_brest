import { UserTableRow } from './user-table-row'
import type { SystemUser } from '../model/users'

type UsersTableProps = {
  users: SystemUser[]
  onEditUser?: (user: SystemUser) => void
}

export function UsersTable({ users, onEditUser }: UsersTableProps) {
  return (
    <section className="overflow-x-auto rounded-lg border border-[#e5e7eb] bg-white">
      <div className="grid min-w-[1120px] grid-cols-[300px_270px_270px_270px_1fr_36px] items-center bg-[#f1f3f5] px-5 py-[10px] text-[12px] font-semibold uppercase leading-[17px] tracking-[0.04em] text-[#5f6b7a]">
        <div>Пользователь</div>
        <div>Роль</div>
        <div>Статус</div>
        <div>Последний вход</div>
        <div />
        <div />
      </div>

      {users.map((user) => (
        <UserTableRow key={user.id} onEdit={() => onEditUser?.(user)} user={user} />
      ))}
    </section>
  )
}
