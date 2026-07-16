import { RoleCard } from './role-card'
import type { AccessRole } from '../../../entities/role/model/roles'

type RolesListProps = {
  expandedRoleId: string
  roles: AccessRole[]
  onEditRole: (role: AccessRole) => void
  onToggleRole: (roleId: string) => void
}

export function RolesList({ expandedRoleId, roles, onEditRole, onToggleRole }: RolesListProps) {
  return (
    <section className="mt-[21px] flex flex-col gap-[10.5px]">
      {roles.map((role) => (
        <RoleCard
          isExpanded={role.id === expandedRoleId}
          key={role.id}
          onEdit={() => onEditRole(role)}
          onToggle={() => onToggleRole(role.id)}
          role={role}
        />
      ))}
    </section>
  )
}
