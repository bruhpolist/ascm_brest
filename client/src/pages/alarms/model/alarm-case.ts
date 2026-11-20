export const conditionLabels = {
  unknown: 'Не проверено',
  active: 'Отклонение сохраняется',
  restored: 'Работа восстановлена',
  expected: 'Штатное состояние',
  invalid: 'Недостоверный сигнал',
} as const
export const resolutionLabels = {
  auto_restored: 'Восстановилось самостоятельно',
  without_repair: 'Устранено без ремонта',
  inspection_ok: 'Осмотр: неисправность не обнаружена',
  repaired: 'Устранено ремонтом',
  expected: 'Подтверждено штатное состояние',
  invalid_signal: 'Сигнал признан недостоверным',
} as const
export const resolutionConditions: Record<string, string> = {
  auto_restored: 'restored',
  without_repair: 'restored',
  inspection_ok: 'restored',
  repaired: 'restored',
  expected: 'expected',
  invalid_signal: 'invalid',
}
export type AlarmCase = {
  alarm: {
    id: string
    title: string
    description: string
    priority: string
    status: string
    deviceId: string | null
    deviceValue: string | null
    parameterLine: string | null
    occurredAt: string
    confirmedAt: string | null
    closedAt: string | null
    processStatus: string
    conditionStatus: keyof typeof conditionLabels
    assessmentNote: string | null
    assessedAt: string | null
    observationUntil: string | null
    resolution: keyof typeof resolutionLabels | null
    resolutionNote: string | null
    ownerName: string | null
    ownerId: string | null
  }
  history: Array<{
    id: string
    action: string
    title: string
    description: string
    actorName: string
    actorRole: string
    occurredAt: string
    details?: Record<string, unknown>
  }>
  inspection: null | {
    id: string
    number: string
    title: string
    status: string
    executor: string
    dueLabel: string
    act: { inspectionOutcome?: string; inspectionNote?: string }
    checklist: unknown[]
  }
  repair: null | {
    id: string
    equipment: string
    substation: string
    status: string
    executorName: string | null
    date: string
    startTime: string
    endTime: string
    reason: string
    impact: string
    comments?: Array<{ id: string; authorName: string; message: string; createdAt: string }>
  }
  assignees: Array<{ id: string; fullName: string }>
  permissions: { respond: boolean; close: boolean }
}
