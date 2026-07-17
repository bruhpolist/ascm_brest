export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'manage'
  | 'approve'
  | 'close'
  | 'apply'
  | 'export'
  | 'clear'

export type RoleName = 'Администратор' | 'Диспетчер' | 'Инженер' | 'Наблюдатель' | 'Не определено'

export type AccessModule =
  | 'Пользователи'
  | 'Устройства'
  | 'Аварии'
  | 'Конфигурации'
  | 'Логирование'
  | 'Интеграции'
  | 'Безопасность'

export type RoleAccess = Partial<Record<AccessModule, PermissionAction[]>>

export type AccessRole = {
  id: string
  name: RoleName
  description: string
  usersCount: number
  color: 'blue' | 'amber' | 'green' | 'violet'
  access: RoleAccess
}

export const permissionActions: Array<{ id: PermissionAction; label: string }> = [
  { id: 'view', label: 'просмотр' },
  { id: 'create', label: 'создание' },
  { id: 'edit', label: 'редактирование' },
  { id: 'delete', label: 'удаление' },
  { id: 'manage', label: 'управление' },
  { id: 'approve', label: 'подтверждение' },
  { id: 'close', label: 'закрытие' },
  { id: 'apply', label: 'применение' },
  { id: 'export', label: 'экспорт' },
  { id: 'clear', label: 'очистка' },
]

export const accessModules: AccessModule[] = [
  'Пользователи',
  'Устройства',
  'Аварии',
  'Конфигурации',
  'Логирование',
  'Интеграции',
  'Безопасность',
]

export const initialRoles: AccessRole[] = [
  {
    id: 'admin',
    name: 'Администратор',
    description: 'Полный доступ ко всем функциям системы',
    usersCount: 1,
    color: 'blue',
    access: Object.fromEntries(
      accessModules.map((module) => [module, permissionActions.map((action) => action.id)]),
    ) as RoleAccess,
  },
  {
    id: 'dispatcher',
    name: 'Диспетчер',
    description: 'Мониторинг и управление аварийными ситуациями',
    usersCount: 4,
    color: 'amber',
    access: {
      Пользователи: ['view'],
      Устройства: ['view', 'manage'],
      Аварии: ['view', 'approve', 'close'],
      Конфигурации: ['view'],
      Логирование: ['view'],
      Интеграции: [],
      Безопасность: [],
    },
  },
  {
    id: 'engineer',
    name: 'Инженер',
    description: 'Настройка и обслуживание устройств',
    usersCount: 2,
    color: 'green',
    access: {
      Пользователи: ['view'],
      Устройства: ['view', 'create', 'edit', 'manage', 'apply'],
      Аварии: ['view', 'close'],
      Конфигурации: ['view', 'edit', 'apply'],
      Логирование: ['view', 'export'],
      Интеграции: ['view'],
      Безопасность: [],
    },
  },
  {
    id: 'observer',
    name: 'Наблюдатель',
    description: 'Только просмотр состояния системы',
    usersCount: 1,
    color: 'violet',
    access: {
      Пользователи: [],
      Устройства: ['view'],
      Аварии: ['view'],
      Конфигурации: [],
      Логирование: ['view'],
      Интеграции: [],
      Безопасность: [],
    },
  },
  {
    id: 'undefined',
    name: 'Не определено',
    description: 'Ограниченный доступ до назначения роли администратором',
    usersCount: 0,
    color: 'blue',
    access: {
      Пользователи: [],
      Устройства: [],
      Аварии: [],
      Конфигурации: [],
      Логирование: [],
      Интеграции: [],
      Безопасность: [],
    },
  },
]

export const roleOptions = initialRoles.map((role) => role.name)

export function countRolePermissions(role: AccessRole) {
  return Object.values(role.access).reduce((count, actions = []) => count + actions.length, 0)
}
