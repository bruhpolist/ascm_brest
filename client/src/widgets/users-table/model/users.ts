import type { RoleName } from '../../../entities/role/model/roles'

export type SystemUserRole = RoleName

export type SystemUserStatus = 'active' | 'inactive-2d' | 'inactive-7d' | 'blocked' | 'temporarily-blocked'
export type SystemUserAccountStatus = 'active' | 'inactive' | 'blocked'

export type SystemUser = {
  id: string
  fullName: string
  email: string
  roleId?: string
  role: SystemUserRole
  accountStatus: SystemUserAccountStatus
  status: SystemUserStatus
  statusLabel?: string
  statusReason?: string
  temporaryBlockedUntil?: string
  lastLogin: string
  avatarTone: 'green' | 'amber' | 'violet' | 'rose' | 'cyan' | 'lime' | 'orange' | 'blue'
}

export const userStatusLabels: Record<SystemUserStatus, string> = {
  active: 'Активен',
  'inactive-2d': 'Неактивен 2д',
  'inactive-7d': 'Неактивен 7д+',
  blocked: 'Заблокирован',
  'temporarily-blocked': 'Временно заблокирован',
}

export const users: SystemUser[] = [
  {
    id: 'ivanov',
    fullName: 'Иванов Алексей Петрович',
    email: 'ivanov@scada.ru',
    role: 'Диспетчер',
    accountStatus: 'active',
    status: 'active',
    lastLogin: '27.02.2026 08:00',
    avatarTone: 'green',
  },
  {
    id: 'petrova',
    fullName: 'Петрова Мария Сергеевна',
    email: 'petrova@scada.ru',
    role: 'Администратор',
    accountStatus: 'active',
    status: 'active',
    lastLogin: '26.02.2026 18:32',
    avatarTone: 'amber',
  },
  {
    id: 'leonov',
    fullName: 'Леонов Кирилл Степанович',
    email: 'leonov@scada.ru',
    role: 'Диспетчер',
    accountStatus: 'active',
    status: 'active',
    lastLogin: '27.02.2026 07:15',
    avatarTone: 'violet',
  },
  {
    id: 'smirnova',
    fullName: 'Смирнова Ольга Николаевна',
    email: 'smirnova@scada.ru',
    role: 'Наблюдатель',
    accountStatus: 'active',
    status: 'inactive-2d',
    lastLogin: '25.02.2026 12:10',
    avatarTone: 'rose',
  },
  {
    id: 'kozlov',
    fullName: 'Козлов Дмитрий Иванович',
    email: 'kozlov@scada.ru',
    role: 'Инженер',
    accountStatus: 'active',
    status: 'active',
    lastLogin: '24.02.2026 09:44',
    avatarTone: 'cyan',
  },
  {
    id: 'fedorova',
    fullName: 'Фёдорова Анна Владимировна',
    email: 'fedorova@scada.ru',
    role: 'Диспетчер',
    accountStatus: 'inactive',
    status: 'inactive-7d',
    lastLogin: '20.02.2026 16:05',
    avatarTone: 'lime',
  },
  {
    id: 'morozov',
    fullName: 'Морозов Виктор Александрович',
    email: 'morozov@scada.ru',
    role: 'Инженер',
    accountStatus: 'blocked',
    status: 'blocked',
    lastLogin: '19.02.2026 11:30',
    avatarTone: 'orange',
  },
  {
    id: 'belova',
    fullName: 'Белова Татьяна Юрьевна',
    email: 'belova@scada.ru',
    role: 'Наблюдатель',
    accountStatus: 'active',
    status: 'active',
    lastLogin: '27.02.2026 09:01',
    avatarTone: 'blue',
  },
]

export function getUserInitials(fullName: string) {
  return fullName
    .split(' ')
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
}
