import { useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import {
  CreateUserModal,
  type UserFormPayload,
} from '../../../features/users/create-user/ui/create-user-modal'
import { PageContainer } from '../../../shared/ui/page-container'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import type { AccessRole } from '../../../entities/role/model/roles'
import type {
  SystemUser,
  SystemUserAccountStatus,
  SystemUserRole,
  SystemUserStatus,
} from '../../../widgets/users-table/model/users'
import { UsersTable } from '../../../widgets/users-table/ui/users-table'

type RoleFilter = 'Все роли' | SystemUserRole

type ApiUser = {
  id: string
  fullName: string
  email: string
  status: SystemUserAccountStatus
  isOnline: boolean
  lastLoginAt: string | null
  roleId: string | null
  roleName: SystemUserRole | null
  temporaryBlockedUntil: string | null
  temporaryBlockReason: string | null
}

const avatarTones: SystemUser['avatarTone'][] = ['green', 'amber', 'violet', 'rose', 'cyan', 'lime', 'orange', 'blue']

function formatLastLogin(value: string | null) {
  if (!value) return 'Нет входов'
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function formatBlockUntil(value: string | null) {
  if (!value) return null
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function mapUserStatus(user: ApiUser): { label?: string; status: SystemUserStatus } {
  const { isOnline, lastLoginAt, status, temporaryBlockedUntil } = user

  if (status === 'blocked') return { status: 'blocked' }
  if (temporaryBlockedUntil) return { status: 'temporarily-blocked' }
  if (isOnline) return { status: 'active' }
  if (!lastLoginAt) return { label: 'Неактивен (недавно)', status: 'inactive-2d' }

  const inactiveDays = (Date.now() - new Date(lastLoginAt).getTime()) / 86_400_000
  const fullDays = Math.max(0, Math.floor(inactiveDays))

  if (fullDays === 0) {
    return { label: 'Неактивен (недавно)', status: 'inactive-2d' }
  }

  if (fullDays >= 30) {
    return { label: 'Неактивен больше месяца', status: 'inactive-7d' }
  }

  if (fullDays >= 7) {
    return { status: 'inactive-7d' }
  }

  return { label: `Неактивен ${fullDays}д`, status: 'inactive-2d' }
}

function mapTemporaryBlockReason(reason: string | null) {
  if (reason === 'failed_attempts') return 'Много неверных попыток входа'
  if (reason === 'session_limit') return 'Превышен лимит параллельных сессий для аккаунта'
  if (reason === 'idle_timeout') return 'Блокировка из-за бездействия'
  if (reason) return reason
  return 'Причина временной блокировки не определена'
}

function mapApiUser(user: ApiUser, index: number): SystemUser {
  const userStatus = mapUserStatus(user)

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    roleId: user.roleId ?? undefined,
    role: user.roleName ?? 'Не определено',
    accountStatus: user.status,
    status: userStatus.status,
    statusLabel: userStatus.label,
    statusReason:
      userStatus.status === 'temporarily-blocked'
        ? [
            mapTemporaryBlockReason(user.temporaryBlockReason),
            formatBlockUntil(user.temporaryBlockedUntil)
              ? `До ${formatBlockUntil(user.temporaryBlockedUntil)}`
              : null,
          ].filter(Boolean).join('. ')
        : undefined,
    temporaryBlockedUntil: user.temporaryBlockedUntil ?? undefined,
    lastLogin: formatLastLogin(user.lastLoginAt),
    avatarTone: avatarTones[index % avatarTones.length],
  }
}

export function UsersPage() {
  const [users, setUsers] = useState<SystemUser[]>([])
  const [roles, setRoles] = useState<AccessRole[]>([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('Все роли')
  const [isCreateModalOpen, setCreateModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<SystemUser | null>(null)

  const roleFilters = useMemo<RoleFilter[]>(
    () => ['Все роли', ...roles.map((role) => role.name)],
    [roles],
  )
  const roleOptions = useMemo(() => roles.map((role) => role.name), [roles])

  function loadUsers() {
    return apiFetch<ApiUser[]>('/users').then((items) => setUsers(items.map(mapApiUser)))
  }

  useEffect(() => {
    Promise.all([
      loadUsers(),
      apiFetch<AccessRole[]>('/roles').then(setRoles),
    ]).catch(() => undefined)
  }, [])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'auth:changed') {
      loadUsers().catch(() => undefined)
    }
  }), [])

  useEffect(() => {
    const nearestBlockEndAt = users.reduce<number | null>((nearest, user) => {
      if (user.status !== 'temporarily-blocked' || !user.temporaryBlockedUntil) {
        return nearest
      }

      const blockEndAt = new Date(user.temporaryBlockedUntil).getTime()

      if (!Number.isFinite(blockEndAt) || blockEndAt <= Date.now()) {
        return nearest
      }

      return nearest === null ? blockEndAt : Math.min(nearest, blockEndAt)
    }, null)

    if (nearestBlockEndAt === null) {
      return undefined
    }

    const timeoutId = window.setTimeout(() => {
      loadUsers().catch(() => undefined)
    }, Math.max(1000, nearestBlockEndAt - Date.now() + 1000))

    return () => window.clearTimeout(timeoutId)
  }, [users])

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

  async function handleCreateUser(payload: UserFormPayload) {
    const role = roles.find((item) => item.name === payload.role)
    await apiFetch('/users', {
      method: 'POST',
      json: {
        fullName: payload.fullName,
        email: payload.email,
        roleId: role?.id,
        status: payload.status,
        password: payload.password,
      },
    })
    await loadUsers()
  }

  async function handleUpdateUser(payload: UserFormPayload) {
    if (!editingUser) {
      return
    }

    const role = roles.find((item) => item.name === payload.role)
    await apiFetch(`/users/${editingUser.id}`, {
      method: 'PUT',
      json: {
        fullName: payload.fullName,
        email: payload.email,
        newPassword: payload.newPassword,
        oldPassword: payload.oldPassword,
        roleId: role?.id,
        status: payload.status,
      },
    })
    await loadUsers()
  }

  async function updateUserAccount(user: SystemUser, overrides: Partial<Pick<SystemUser, 'accountStatus' | 'roleId'>>) {
    await apiFetch(`/users/${user.id}`, {
      method: 'PUT',
      json: {
        fullName: user.fullName,
        email: user.email,
        roleId: overrides.roleId ?? user.roleId,
        status: overrides.accountStatus ?? user.accountStatus,
      },
    })
    await loadUsers()
  }

  async function handleRoleChange(user: SystemUser, roleName: SystemUserRole) {
    if (roleName === user.role) {
      return
    }

    const role = roles.find((item) => item.name === roleName)
    await updateUserAccount(user, { roleId: role?.id })
  }

  async function handleBlockToggle(user: SystemUser) {
    if (user.accountStatus === 'blocked' || user.status === 'temporarily-blocked') {
      await apiFetch(`/users/${user.id}/unblock`, { method: 'POST' })
      await loadUsers()
      return
    }

    await updateUserAccount(user, { accountStatus: 'blocked' })
  }

  async function handleDeleteUser(user: SystemUser) {
    const confirmed = window.confirm(`Удалить пользователя ${user.fullName}?`)

    if (!confirmed) {
      return
    }

    await apiFetch(`/users/${user.id}`, { method: 'DELETE' })
    await loadUsers()
  }

  return (
    <>
      <PageContainer className="users-page">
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
            onBlockToggle={handleBlockToggle}
            onDeleteUser={handleDeleteUser}
            users={filteredUsers}
            onEditUser={(user) => {
              setEditingUser(user)
              setCreateModalOpen(true)
            }}
            onRoleChange={handleRoleChange}
            roleOptions={roleOptions}
          />
        </div>
      </PageContainer>

      <CreateUserModal
        isOpen={isCreateModalOpen}
        key={editingUser?.id ?? 'create-user'}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={editingUser ? handleUpdateUser : handleCreateUser}
        roleOptions={roleOptions}
        user={editingUser}
      />
    </>
  )
}
