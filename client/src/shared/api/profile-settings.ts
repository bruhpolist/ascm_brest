import { apiFetch } from './http'

export type WorkspaceSettings = {
  alarmsAutoRefresh: boolean
  alarmsCloseConfirmation: 'always' | 'critical'
  alarmsCriticalSound: boolean
  alarmsDefaultSort: 'criticality' | 'time' | 'status'
  alarmsExpandTimeline: boolean
  repairsAutoFilterInProgress: boolean
  repairsCommentTemplate: string
  repairsHideCompletedOlderThanDays: number
  repairsNotificationScope: 'all' | 'mine'
  repairsNotifyBeforeMinutes: number
  repairsShowMineFirst: boolean
  repairsStartNotificationsEnabled: boolean
  shiftEnd: string
  shiftEventPriorities: string[]
  shiftOnlyMyAlarms: boolean
  shiftOnlyMyRepairs: boolean
  shiftStart: string
  workDays: number[]
}

export const defaultWorkspaceSettings: WorkspaceSettings = {
  alarmsAutoRefresh: true,
  alarmsCloseConfirmation: 'critical',
  alarmsCriticalSound: true,
  alarmsDefaultSort: 'criticality',
  alarmsExpandTimeline: false,
  repairsAutoFilterInProgress: false,
  repairsCommentTemplate: '',
  repairsHideCompletedOlderThanDays: 30,
  repairsNotificationScope: 'mine',
  repairsNotifyBeforeMinutes: 10,
  repairsShowMineFirst: true,
  repairsStartNotificationsEnabled: false,
  shiftEnd: '20:00',
  shiftEventPriorities: ['Критичная', 'Высокая'],
  shiftOnlyMyAlarms: false,
  shiftOnlyMyRepairs: false,
  shiftStart: '08:00',
  workDays: [1, 2, 3, 4, 5],
}

export function getWorkspaceSettings() {
  return apiFetch<WorkspaceSettings>('/profile/workspace-settings')
}
