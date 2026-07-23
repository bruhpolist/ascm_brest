import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { ManageRoleModal } from '../../../features/roles/manage-role/ui/manage-role-modal'
import {
  accessModules,
  initialRoles,
  permissionActions,
  type AccessRole,
  type RoleAccess,
  type RoleName,
} from '../../../entities/role/model/roles'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { PageContainer } from '../../../shared/ui/page-container'
import { RolesList } from '../../../widgets/roles-list/ui/roles-list'

type ApiRole = Omit<AccessRole, 'access'> & {
  permissions: RoleAccess & { all?: boolean }
}

type RoleUser = {
  id: string
  fullName: string
  email: string
  status: string
  roleId: string | null
  roleName: RoleName | null
}

function mapRole(role: ApiRole): AccessRole {
  const access =
    role.permissions?.all
      ? (Object.fromEntries(
          accessModules.map((module) => [module, permissionActions.map((action) => action.id)]),
        ) as RoleAccess)
      : role.permissions ?? {}

  return {
    ...role,
    access,
  }
}

export function RolesPage() {
  const [roles, setRoles] = useState<AccessRole[]>(initialRoles)
  const [expandedRoleId, setExpandedRoleId] = useState('dispatcher')
  const [editingRole, setEditingRole] = useState<AccessRole | null>(null)
  const [isModalOpen, setModalOpen] = useState(false)
  const [users, setUsers] = useState<RoleUser[]>([])

  const roleByName = useMemo(() => new Map(roles.map((role) => [role.name, role])), [roles])

  const loadRoles = useCallback(() => {
    return apiFetch<ApiRole[]>('/roles').then((items) => {
      const mappedRoles = items.map(mapRole)
      setRoles(mappedRoles)
      if (!mappedRoles.some((role) => role.id === expandedRoleId)) {
        setExpandedRoleId(mappedRoles[0]?.id ?? '')
      }
    })
  }, [expandedRoleId])

  const loadUsers = useCallback(() => {
    return apiFetch<RoleUser[]>('/users').then(setUsers)
  }, [])

  useEffect(() => {
    Promise.all([loadRoles(), loadUsers()]).catch(() => undefined)
  }, [loadRoles, loadUsers])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'auth:changed') {
      Promise.all([loadRoles(), loadUsers()]).catch(() => undefined)
    }
  }), [loadRoles, loadUsers])

  async function handleRoleChange(user: RoleUser, roleId: string) {
    const role = roles.find((item) => item.id === roleId)
    await apiFetch(`/users/${user.id}`, {
      method: 'PUT',
      json: {
        fullName: user.fullName,
        email: user.email,
        roleId,
        status: user.status,
      },
    })
    setUsers((currentUsers) =>
      currentUsers.map((item) =>
        item.id === user.id
          ? {
              ...item,
              roleId,
              roleName: role?.name ?? item.roleName,
            }
          : item,
      ),
    )
    await loadRoles()
  }

  return (
    <>
      <PageContainer className="roles-page">
        <header className="flex min-h-14 items-start justify-between gap-6">
          <div>
            <h1 className="m-0 text-[30px] font-semibold leading-9 text-[#111827]">Роли и права</h1>
            <p className="m-0 text-[14px] leading-5 text-[#6b7280]">
              Управление ролями и матрицей доступа
            </p>
          </div>

          <button
            className="mt-2.5 inline-flex h-9 items-center gap-2 rounded-lg border-0 bg-[#1f1f1f] px-4 text-[14px] font-medium leading-5 text-white"
            onClick={() => {
              setEditingRole(null)
              setModalOpen(true)
            }}
            type="button"
          >
            <Plus size={14} />
            Создать роль
          </button>
        </header>

        <RolesList
          expandedRoleId={expandedRoleId}
          onEditRole={(role) => {
            setEditingRole(role)
            setModalOpen(true)
          }}
          onToggleRole={(roleId) =>
            setExpandedRoleId((currentRoleId) => (currentRoleId === roleId ? '' : roleId))
          }
          roles={roles}
        />

        <section className="mt-[21px] overflow-hidden rounded-lg border border-[#e5e7eb] bg-white">
          <div className="border-b border-[#e5e7eb] px-5 py-4">
            <h2 className="m-0 text-[18px] font-semibold leading-6 text-[#111827]">
              Назначение ролей пользователям
            </h2>
            <p className="m-0 pt-1 text-[14px] leading-5 text-[#6b7280]">
              Изменения сразу сохраняются в базе данных
            </p>
          </div>

          <div className="divide-y divide-[#e5e7eb]">
            {users.map((user) => (
              <div
                className="grid grid-cols-[minmax(260px,1fr)_240px_240px] items-center gap-4 px-5 py-3 max-[900px]:grid-cols-1"
                key={user.id}
              >
                <div>
                  <div className="text-[14px] font-semibold leading-5 text-[#111827]">{user.fullName}</div>
                  <div className="text-[12px] leading-[17px] text-[#6b7280]">{user.email}</div>
                </div>

                <div className="text-[14px] leading-5 text-[#6b7280]">
                  Текущая роль: {user.roleName ?? 'Не определено'}
                </div>

                <select
                  className="h-10 rounded-md border border-[#d8e0ea] bg-white px-3 text-[14px] text-[#111827] outline-none"
                  onChange={(event) => handleRoleChange(user, event.target.value)}
                  value={user.roleId ?? roleByName.get('Не определено')?.id ?? ''}
                >
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>
      </PageContainer>

      <ManageRoleModal
        isOpen={isModalOpen}
        key={editingRole?.id ?? 'create-role'}
        onClose={() => setModalOpen(false)}
        onSubmit={(payload) => {
          if (editingRole) {
            apiFetch(`/roles/${editingRole.id}`, {
              method: 'PUT',
              json: {
                name: payload.name,
                description: payload.description,
                permissions: payload.access,
              },
            })
              .then(() => loadRoles())
              .catch(() => undefined)
            return
          }

          apiFetch('/roles', {
            method: 'POST',
            json: {
              name: payload.name,
              description: payload.description,
              permissions: payload.access,
            },
          })
            .then(() => loadRoles())
            .catch(() => undefined)
        }}
        role={editingRole}
      />
    </>
  )
}
