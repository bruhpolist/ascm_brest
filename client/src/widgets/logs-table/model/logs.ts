export type AuditStatus = 'success' | 'error' | 'warning'

export type AuditDenialReasonCode =
  | 'account_blocked_by_admin'
  | 'insufficient_permissions'
  | 'invalid_credentials'
  | 'invalid_password_attempts'
  | 'ip_temporarily_blocked'
  | 'session_expired'
  | 'session_limit_exceeded'
  | 'unknown'

export type AuditLog = {
  id: string
  auditId: number
  createdAt: string
  user: string
  event: string
  object: string
  ipAddress: string
  status: AuditStatus
  denialReason?: string
  denialReasonCode?: AuditDenialReasonCode
}

export type AuditPeriodFilter = 'all' | 'today' | '7d' | '30d'

export const periodOptions: Array<{ value: AuditPeriodFilter; label: string }> = [
  { value: 'all', label: 'За всё время' },
  { value: 'today', label: 'Сегодня' },
  { value: '7d', label: 'Последние 7 дней' },
  { value: '30d', label: 'Последние 30 дней' },
]

export const userOptions = ['admin', 'gai', 'smart_city'] as const

export const eventTypeOptions = [
  'Авторизация',
  'Включение',
  'Отключение',
  'Редактирование параметра',
  'Редактирование подстанции',
  'Редактирование устройства',
  'Создание линейного выключателя',
  'Создание параметра',
  'Создание устройства',
  'Удаление параметра',
  'Удаление устройства',
  'Управление сигналом',
] as const

export const objectOptions = [
  'ТП №4 г. Брест (адрес 2036)',
  'ТП №4 г. Брест (адрес 2035)',
  'ТП №4 г. Брест (адрес 2032)',
  'ТП №2 г. Брест (адрес 2036)',
  'ТП №2 г. Брест (адрес 2032)',
  'ТП №2 г. Брест (адрес 2031)',
  'ТП №4 г. Брест (адрес 2031)',
  'ТП №2 г. Брест (адрес 2035)',
  'ТП №4 г. Брест (адрес 2040)',
  'ТП №1 г. Брест (адрес 2032)',
  'ТП №1 г. Брест (адрес 2031)',
  'ТП №4 г. Брест (адрес 2039)',
  '0,6 кВ запасной выключатель (ЗВ) ячейка №1',
  '0,6 кВ запасной выключатель (ЗВ 1) ячейка №7',
  '0,6 кВ запасной выключатель (ЗВ) ячейка №3',
  '0,6 кВ катодный выключатель №1 (КВ 1) ячейка №1',
  '0,6 кВ катодный выключатель №1 (КВ 1) ячейка №8',
  '0,6 кВ катодный выключатель №2 (КВ 2) ячейка №2',
  '0,6 кВ линейный выключатель (ЛВ 2) ячейка №2, Ф-32',
  '0,6 кВ линейный выключатель (ЛВ 2) ячейка №5, Ф-6',
  '0,6 кВ линейный выключатель (ЛВ 1) ячейка №1, Ф-0',
] as const

export const statusLabels: Record<AuditStatus, string> = {
  success: 'Успешно',
  error: 'Отказано',
  warning: 'Внимание',
}

export const denialReasonLabels: Record<AuditDenialReasonCode, string> = {
  account_blocked_by_admin: 'Аккаунт заблокирован администратором',
  insufficient_permissions: 'Недостаточно прав',
  invalid_credentials: 'Неверный email или пароль',
  invalid_password_attempts: 'Неверный пароль (×3)',
  ip_temporarily_blocked: 'Вход временно заблокирован',
  session_expired: 'Сессия истекла',
  session_limit_exceeded: 'Превышен лимит сессий',
  unknown: 'Причина отказа не определена',
}

export function getReadableDenialReason(log: Pick<AuditLog, 'denialReason' | 'denialReasonCode' | 'status'>) {
  if (log.status !== 'error') {
    return ''
  }

  if (log.denialReasonCode) {
    return denialReasonLabels[log.denialReasonCode]
  }

  if (log.denialReason) {
    return log.denialReason
  }

  return denialReasonLabels.unknown
}

export const demoLogs: AuditLog[] = [
  {
    id: 'audit-1397',
    auditId: 1397,
    createdAt: '2026-07-16T11:56:00.000Z',
    user: 'admin',
    event: 'Включение',
    object: 'ТП №4 г. Брест (адрес 2036)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1396',
    auditId: 1396,
    createdAt: '2026-07-16T11:48:24.000Z',
    user: 'admin',
    event: 'Отключение',
    object: 'ТП №4 г. Брест (адрес 2035)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1395',
    auditId: 1395,
    createdAt: '2026-07-16T01:46:31.000Z',
    user: 'admin',
    event: 'Включение',
    object: 'ТП №4 г. Брест (адрес 2032)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1394',
    auditId: 1394,
    createdAt: '2026-07-16T01:41:18.000Z',
    user: 'admin',
    event: 'Включение',
    object: 'ТП №2 г. Брест (адрес 2036)',
    ipAddress: '192.168.10.111',
    status: 'error',
    denialReasonCode: 'insufficient_permissions',
  },
  {
    id: 'audit-1393',
    auditId: 1393,
    createdAt: '2026-07-16T00:59:33.000Z',
    user: 'admin',
    event: 'Включение',
    object: 'ТП №2 г. Брест (адрес 2032)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1392',
    auditId: 1392,
    createdAt: '2026-07-15T22:12:15.000Z',
    user: 'admin',
    event: 'Отключение',
    object: 'ТП №2 г. Брест (адрес 2031)',
    ipAddress: '192.168.10.111',
    status: 'error',
    denialReasonCode: 'invalid_password_attempts',
  },
  {
    id: 'audit-1391',
    auditId: 1391,
    createdAt: '2026-07-15T21:58:10.000Z',
    user: 'admin',
    event: 'Отключение',
    object: 'ТП №4 г. Брест (адрес 2031)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1390',
    auditId: 1390,
    createdAt: '2026-07-15T21:51:30.000Z',
    user: 'admin',
    event: 'Отключение',
    object: 'ТП №2 г. Брест (адрес 2035)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1389',
    auditId: 1389,
    createdAt: '2026-07-13T22:56:26.000Z',
    user: 'admin',
    event: 'Включение',
    object: 'ТП №4 г. Брест (адрес 2040)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1388',
    auditId: 1388,
    createdAt: '2026-07-13T22:56:21.000Z',
    user: 'admin',
    event: 'Включение',
    object: 'ТП №4 г. Брест (адрес 2036)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1387',
    auditId: 1387,
    createdAt: '2026-07-13T22:56:01.000Z',
    user: 'admin',
    event: 'Включение',
    object: 'ТП №1 г. Брест (адрес 2032)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1386',
    auditId: 1386,
    createdAt: '2026-07-13T22:37:25.000Z',
    user: 'admin',
    event: 'Отключение',
    object: 'ТП №1 г. Брест (адрес 2031)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1385',
    auditId: 1385,
    createdAt: '2026-07-13T21:50:33.000Z',
    user: 'admin',
    event: 'Отключение',
    object: 'ТП №4 г. Брест (адрес 2039)',
    ipAddress: '192.168.10.111',
    status: 'success',
  },
  {
    id: 'audit-1384',
    auditId: 1384,
    createdAt: '2026-07-13T15:42:10.000Z',
    user: 'gai',
    event: 'Редактирование параметра',
    object: '0,6 кВ запасной выключатель (ЗВ) ячейка №1',
    ipAddress: '192.168.10.112',
    status: 'success',
  },
  {
    id: 'audit-1383',
    auditId: 1383,
    createdAt: '2026-07-13T14:15:45.000Z',
    user: 'smart_city',
    event: 'Редактирование подстанции',
    object: 'ТП №4 г. Брест (адрес 2036)',
    ipAddress: '192.168.10.113',
    status: 'success',
  },
]
