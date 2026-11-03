import type { RoleName } from '../../../entities/role/model/roles'

export type NotificationSettings = {
  alarmPriorities: string[]
  channelInApp: boolean
  enabled: boolean
  notifyAlarmUpdates: boolean
  notifyAssignedRepairs: boolean
  notifyAuditDeviceActions: boolean
  notifyNewAlarms: boolean
  notifyRepairComments: boolean
  notifyRepairStatusChanges: boolean
  quietHoursEnabled: boolean
  quietHoursEnd: string
  quietHoursStart: string
  subscribedAlarmIds: string[]
  subscribedDeviceIds: string[]
}

export const defaultNotificationSettings: NotificationSettings = {
  alarmPriorities: ['Критичная', 'Высокая'],
  channelInApp: true,
  enabled: true,
  notifyAlarmUpdates: true,
  notifyAssignedRepairs: true,
  notifyAuditDeviceActions: false,
  notifyNewAlarms: true,
  notifyRepairComments: true,
  notifyRepairStatusChanges: true,
  quietHoursEnabled: false,
  quietHoursEnd: '07:00',
  quietHoursStart: '22:00',
  subscribedAlarmIds: [],
  subscribedDeviceIds: [],
}

export const notificationRolePresets: Record<
  RoleName,
  { description: string; settings: NotificationSettings }
> = {
  Администратор: {
    description: 'Все критичные события, аудит устройств и изменения ремонтов.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная', 'Высокая', 'Средняя', 'Низкая'],
      notifyAuditDeviceActions: true,
    },
  },
  Диспетчер: {
    description:
      'Аварии всех рабочих приоритетов и оперативные статусы ремонтов.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная', 'Высокая', 'Средняя'],
      notifyAuditDeviceActions: true,
      notifyRepairComments: false,
    },
  },
  Инженер: {
    description: 'Назначенные ремонты, комментарии и критичные аварии.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная', 'Высокая'],
      notifyAlarmUpdates: false,
      notifyAuditDeviceActions: true,
      notifyNewAlarms: true,
    },
  },
  Наблюдатель: {
    description: 'Только аварии высокого уровня без ремонтных и audit-событий.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная', 'Высокая'],
      notifyAlarmUpdates: true,
      notifyAssignedRepairs: false,
      notifyAuditDeviceActions: false,
      notifyRepairComments: false,
      notifyRepairStatusChanges: false,
    },
  },
  'Не определено': {
    description: 'Минимальный набор до назначения роли.',
    settings: {
      ...defaultNotificationSettings,
      alarmPriorities: ['Критичная'],
      notifyAlarmUpdates: false,
      notifyAssignedRepairs: false,
      notifyAuditDeviceActions: false,
      notifyRepairComments: false,
      notifyRepairStatusChanges: false,
    },
  },
}
