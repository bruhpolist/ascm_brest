import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import {
  CreateUserModal,
  type UserFormPayload,
} from '../../../features/users/create-user/ui/create-user-modal'
import {
  users as initialUsers,
  type SystemUser,
  type SystemUserRole,
} from '../../../widgets/users-table/model/users'
import { UsersTable } from '../../../widgets/users-table/ui/users-table'

type RoleFilter = 'Все роли' | SystemUserRole

const roleFilters: RoleFilter[] = ['Все роли', 'Администратор', 'Диспетчер', 'Инженер']

export function UsersPage() {
  const [users, setUsers] = useState<SystemUser[]>(initialUsers)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('Все роли')
  const [isCreateModalOpen, setCreateModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null)

  const filteredUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return users.filter((user) => {
      const matchesRole = roleFilter === 'Все роли' || user.role === roleFilter
      const matchesSearch =
        normalizedSearch.length === 0 ||
        user.fullName.toLowerCase().includes(normalizedSearch) ||
        user.email.toLowerCase().includes(normalizedSearch)

      return matchesRole && matchesSearch
    })
  }, [roleFilter, search, users])

  function handleCreateUser(payload: UserFormPayload) {
    setUsers((currentUsers) => [
      ...currentUsers,
      {
        id: `user-${Date.now()}`,
        ...payload,
        avatarTone: 'blue',
      },
    ])
  }

  function handleUpdateUser(payload: UserFormPayload) {
    if (!editingUser) {
      return
    }

    setUsers((currentUsers) =>
      currentUsers.map((user) =>
        user.id === editingUser.id
          ? {
              ...user,
              ...payload,
            }
          : user,
      ),
    )
  }

  return (
    <>
      <section className="-mx-10 -mb-[60px] -mt-9 px-[35px] pb-[108px] pt-7 max-[900px]:px-6">
        <div className="mx-auto max-w-[1631px]">
          <header className="flex min-h-14 items-start justify-between gap-6">
            <div>
              <div className="flex h-9 items-start gap-[8.5px]">
                <h1 className="m-0 text-[30px] font-semibold leading-[36px] text-[#111827]">
                  Пользователи
                </h1>
                <span className="mt-[11px] grid h-[22px] min-w-6 place-items-center rounded-full bg-[#f3f4f6] px-2 text-[12px] leading-[18px] text-[#6b7280]">
                  {users.length}
                </span>
              </div>
              <p className="m-0 text-[14px] leading-5 text-[#6b7280]">
                Управление учётными записями системы
              </p>
            </div>

            <button
              className="mt-2 inline-flex h-10 items-center gap-2 rounded-xl border-0 bg-[#1f1f1f] px-4 text-[14px] font-medium leading-5 text-white"
              onClick={() => {
                setEditingUser(null)
                setCreateModalOpen(true)
              }}
              type="button"
            >
              <Plus size={16} />
              Добавить пользователя
            </button>
          </header>

          <section className="mt-[21px] flex min-h-[66px] items-center justify-between gap-4 rounded-lg border border-[#e5e7eb] bg-white px-[15px] py-[15px] max-[900px]:flex-col max-[900px]:items-stretch">
            <label className="flex h-9 w-[222px] items-center gap-4 rounded-md border border-[#d7dce3] bg-[#f3f5f7] px-[13px] max-[900px]:w-full">
              <Search size={13} className="shrink-0 text-[#5f6b7a]" />
              <input
                className="min-w-0 flex-1 border-0 bg-transparent text-[12px] leading-[15px] text-[#111827] outline-none placeholder:text-[#6b7280]"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Поиск по имени или email..."
                value={search}
              />
            </label>

            <div className="flex items-center gap-2.5 max-[900px]:flex-wrap">
              {roleFilters.map((filter) => {
                const isActive = filter === roleFilter
                return (
                  <button
                    className={`h-10 rounded-xl border-0 px-4 text-[14px] font-medium leading-5 ${
                      isActive ? 'bg-[#1f1f1f] text-white' : 'bg-[#f4f4f5] text-[#111827]'
                    }`}
                    key={filter}
                    onClick={() => setRoleFilter(filter)}
                    type="button"
                  >
                    {filter}
                  </button>
                )
              })}
            </div>
          </section>

          <div className="motion-section mt-[21px]" key={`${roleFilter}-${search}`}>
            <UsersTable
              users={filteredUsers}
              onEditUser={(user) => {
                setEditingUser(user)
                setCreateModalOpen(true)
              }}
            />
          </div>
        </div>
      </section>

      <CreateUserModal
        isOpen={isCreateModalOpen}
        key={editingUser?.id ?? 'create-user'}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={editingUser ? handleUpdateUser : handleCreateUser}
        user={editingUser}
      />
    </>
  )
}
