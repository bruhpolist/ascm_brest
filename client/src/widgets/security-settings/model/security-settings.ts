import type { LucideIcon } from 'lucide-react'
import { Clock3, KeyRound, LockKeyhole, Shield, TriangleAlert } from 'lucide-react'

export type SecuritySettingRow =
  | {
      type: 'number'
      key: keyof SecuritySettings
      label: string
      value: string
      unit: string
      description?: string
    }
  | {
      type: 'text'
      key: keyof SecuritySettings
      label: string
      value: string
      placeholder?: string
      description?: string
    }
  | {
      type: 'switch'
      key: keyof SecuritySettings
      label: string
      enabled: boolean
      description?: string
    }
  | {
      type: 'segments'
      key: keyof SecuritySettings
      label: string
      options: string[]
      activeOption: string
    }

export type SecuritySettingCard = {
  id: string
  title: string
  icon: LucideIcon
  tone: 'blue' | 'green' | 'amber' | 'red'
  rows: SecuritySettingRow[]
}

export type SecuritySettings = {
  passwordMinLength: number
  passwordRequireUppercase: boolean
  passwordRequireDigits: boolean
  passwordRequireSpecial: boolean
  allowedEmailDomain: string
  passwordExpiresDays: number
  passwordHistoryCount: number
  twoFactorEnabled: boolean
  twoFactorMethod: string
  sessionIdleTimeoutMinutes: number
  maxParallelSessions: number
  blockOnSessionLimit: boolean
  failedAttemptsLimit: number
  lockoutDurationMinutes: number
  ipWhitelistEnabled: boolean
  allowedIpAddresses: string[]
}

export const defaultSecuritySettings: SecuritySettings = {
  passwordMinLength: 8,
  passwordRequireUppercase: true,
  passwordRequireDigits: true,
  passwordRequireSpecial: true,
  allowedEmailDomain: '',
  passwordExpiresDays: 90,
  passwordHistoryCount: 5,
  twoFactorEnabled: false,
  twoFactorMethod: 'TOTP',
  sessionIdleTimeoutMinutes: 30,
  maxParallelSessions: 3,
  blockOnSessionLimit: true,
  failedAttemptsLimit: 5,
  lockoutDurationMinutes: 15,
  ipWhitelistEnabled: false,
  allowedIpAddresses: [],
}

export function getSecuritySettingCards(settings: SecuritySettings): SecuritySettingCard[] {
  return [
  {
    id: 'password-policy',
    title: 'Политика паролей',
    icon: LockKeyhole,
    tone: 'blue',
    rows: [
      { type: 'number', key: 'passwordMinLength', label: 'Минимальная длина', value: String(settings.passwordMinLength), unit: 'симв.' },
      { type: 'switch', key: 'passwordRequireUppercase', label: 'Заглавные буквы', enabled: settings.passwordRequireUppercase },
      { type: 'switch', key: 'passwordRequireDigits', label: 'Цифры обязательны', enabled: settings.passwordRequireDigits },
      { type: 'switch', key: 'passwordRequireSpecial', label: 'Спецсимволы', enabled: settings.passwordRequireSpecial },
      {
        type: 'text',
        key: 'allowedEmailDomain',
        label: 'Домен email',
        description: 'Например: scada, gmail или company.com',
        placeholder: 'scada',
        value: settings.allowedEmailDomain,
      },
      { type: 'number', key: 'passwordExpiresDays', label: 'Срок действия', value: String(settings.passwordExpiresDays), unit: 'дней' },
      {
        type: 'number',
        key: 'passwordHistoryCount',
        label: 'История паролей',
        description: 'Нельзя повторять последние N',
        value: String(settings.passwordHistoryCount),
        unit: 'паролей',
      },
    ],
  },
  {
    id: 'two-factor',
    title: 'Двухфакторная аутентификация',
    icon: Shield,
    tone: 'green',
    rows: [
      {
        type: 'switch',
        key: 'twoFactorEnabled',
        label: 'Включить 2FA',
        description: 'Обязательно для всех пользователей',
        enabled: settings.twoFactorEnabled,
      },
      {
        type: 'segments',
        key: 'twoFactorMethod',
        label: 'Метод',
        options: ['TOTP', 'SMS', 'Email'],
        activeOption: settings.twoFactorMethod,
      },
    ],
  },
  {
    id: 'sessions',
    title: 'Настройки сессий',
    icon: Clock3,
    tone: 'amber',
    rows: [
      { type: 'number', key: 'sessionIdleTimeoutMinutes', label: 'Таймаут неактивности', value: String(settings.sessionIdleTimeoutMinutes), unit: 'мин' },
      { type: 'number', key: 'maxParallelSessions', label: 'Макс. параллельных сессий', value: String(settings.maxParallelSessions), unit: 'шт' },
      { type: 'switch', key: 'blockOnSessionLimit', label: 'Блокировать при превышении', enabled: settings.blockOnSessionLimit },
    ],
  },
  {
    id: 'blocking',
    title: 'Блокировки и IP',
    icon: TriangleAlert,
    tone: 'red',
    rows: [
      { type: 'number', key: 'failedAttemptsLimit', label: 'Попыток до блокировки', value: String(settings.failedAttemptsLimit), unit: 'раз' },
      { type: 'number', key: 'lockoutDurationMinutes', label: 'Длительность блокировки', value: String(settings.lockoutDurationMinutes), unit: 'мин' },
      {
        type: 'switch',
        key: 'ipWhitelistEnabled',
        label: 'Белый список IP',
        description: 'Разрешить только указанные адреса',
        enabled: settings.ipWhitelistEnabled,
      },
      {
        type: 'text',
        key: 'allowedIpAddresses',
        label: 'Разрешенные IP',
        description: 'Через запятую: 127.0.0.1, 192.168.1.*, 10.0.0.0/8',
        placeholder: '127.0.0.1, 192.168.1.*',
        value: (settings.allowedIpAddresses ?? []).join(', '),
      },
    ],
  },
]
}

export const saveSecurityIcon = KeyRound
