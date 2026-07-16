import { useState } from 'react'
import { Plus } from 'lucide-react'
import { ManageRoleModal } from '../../../features/roles/manage-role/ui/manage-role-modal'
import { initialRoles, type AccessRole } from '../../../entities/role/model/roles'
import { RolesList } from '../../../widgets/roles-list/ui/roles-list'

export function RolesPage() {
  const [roles, setRoles] = useState<AccessRole[]>(initialRoles)
  const [expandedRoleId, setExpandedRoleId] = useState('dispatcher')
  const [editingRole, setEditingRole] = useState<AccessRole | null>(null)
  const [isModalOpen, setModalOpen] = useState(false)

  return (
    <>
      <section className="-mx-10 -mb-[60px] -mt-9 px-[35px] pb-[108px] pt-7 max-[900px]:px-6">
        <div className="mx-auto max-w-[1631px]">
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
        </div>
      </section>

      <ManageRoleModal
        isOpen={isModalOpen}
        key={editingRole?.id ?? 'create-role'}
        onClose={() => setModalOpen(false)}
        onSubmit={(payload) => {
          if (editingRole) {
            setRoles((currentRoles) =>
              currentRoles.map((role) =>
                role.id === editingRole.id
                  ? {
                      ...role,
                      ...payload,
                    }
                  : role,
              ),
            )
            return
          }

          const nextRole: AccessRole = {
            id: `role-${Date.now()}`,
            color: 'blue',
            ...payload,
          }
          setRoles((currentRoles) => [...currentRoles, nextRole])
          setExpandedRoleId(nextRole.id)
        }}
        role={editingRole}
      />
    </>
  )
}
