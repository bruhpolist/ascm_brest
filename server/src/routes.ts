import { Router } from 'express'
import {
  clearAuthCookie,
  createSession,
  destroySession,
  getClientIp,
  getSecuritySettings,
  getSessionContext,
  requireAdmin,
  requireAuth,
  requirePermission,
  setAuthCookie,
  validateEmailPolicy,
  validatePasswordPolicy,
} from './auth.js'
import { db } from './db.js'
import { broadcastRealtime, broadcastRealtimeToUser } from './realtime.js'

export const apiRouter = Router()

function mapUser(row: { avatarUrl?: string | null; id: string; fullName: string; email: string; position: string }) {
  const [firstName = '', ...lastNameParts] = row.fullName.trim().split(/\s+/)

  return {
    id: row.id,
    avatarUrl: row.avatarUrl ?? null,
    firstName,
    lastName: lastNameParts.join(' '),
    email: row.email,
    position: row.position,
  }
}

function mapRoleColor(name: string) {
  if (name === 'Администратор') return 'blue'
  if (name === 'Диспетчер') return 'amber'
  if (name === 'Инженер') return 'green'
  if (name === 'Наблюдатель') return 'violet'
  return 'blue'
}

function mapTemporaryBlockReason(reason: string | null) {
  if (reason === 'failed_attempts') return 'Много неверных попыток входа'
  if (reason === 'session_limit') return 'Превышен лимит параллельных сессий для аккаунта'
  if (reason === 'idle_timeout') return 'Блокировка из-за бездействия'
  return 'Причина временной блокировки не определена'
}

function mapWeatherDescription(code: number | undefined) {
  if (code == null) return 'Данные погоды недоступны'
  if (code === 0) return 'Ясно, без осадков'
  if ([1, 2, 3].includes(code)) return 'Переменная облачность'
  if ([45, 48].includes(code)) return 'Туман'
  if (code >= 51 && code <= 67) return 'Дождь'
  if (code >= 71 && code <= 86) return 'Снег'
  if (code >= 95) return 'Гроза'
  return 'Облачно'
}

function formatWeatherDayLabel(value: string) {
  const date = new Date(`${value}T12:00:00+03:00`)
  const weekday = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Minsk',
    weekday: 'short',
  }).format(date)
  const day = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    timeZone: 'Europe/Minsk',
  }).format(date)

  return `${weekday.replace('.', '')} ${day}`
}

function formatWeatherHourLabel(value: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Minsk',
  }).format(new Date(value))
}

function formatShortName(fullName: string) {
  const [lastName = '', firstName = '', middleName = ''] = fullName.trim().split(/\s+/)
  const firstInitial = firstName ? `${firstName[0]}.` : ''
  const middleInitial = middleName ? `${middleName[0]}.` : ''
  return [lastName, `${firstInitial}${middleInitial}`].filter(Boolean).join(' ')
}

function formatRepairDate(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value)
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Minsk',
    year: 'numeric',
  }).format(date)
}

function normalizeRepairDate(value: unknown) {
  if (typeof value !== 'string') {
    return ''
  }

  const trimmed = value.trim()
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(trimmed)

  if (match) {
    return `${match[3]}-${match[2]}-${match[1]}`
  }

  return trimmed
}

function normalizeRepairTime(value: unknown) {
  if (typeof value !== 'string') {
    return ''
  }

  return value.trim().slice(0, 5)
}

function calculateDurationLabel(startTime: string, endTime: string) {
  const [startHours = '0'] = startTime.split(':')
  const [endHours = '0'] = endTime.split(':')
  const duration = Math.max(1, Number(endHours) - Number(startHours))

  if (duration === 1) return '1 час'
  if (duration > 1 && duration < 5) return `${duration} часа`
  return `${duration} часов`
}

function mapRepair(row: {
  commentsCount: number
  durationLabel: string
  endTime: string
  equipment: string
  executorName: string | null
  id: string
  impact: string
  plannedDate: string | Date
  priority: string
  reason: string
  repairType: string
  startTime: string
  status: string
  substation: string
}) {
  return {
    commentsCount: row.commentsCount,
    date: formatRepairDate(row.plannedDate),
    duration: row.durationLabel,
    equipment: row.equipment,
    executorName: row.executorName,
    id: row.id,
    impact: row.impact,
    priority: row.priority,
    reason: row.reason,
    repairType: row.repairType,
    status: row.status,
    substation: row.substation,
    time: `${normalizeRepairTime(row.startTime)}-${normalizeRepairTime(row.endTime)}`,
  }
}

function mapRepairComment(row: {
  authorName: string
  createdAt: string | Date
  id: string
  message: string
}) {
  const createdAt = row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt)

  return {
    authorName: row.authorName,
    createdAt,
    id: row.id,
    message: row.message,
    timeLabel: new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      month: '2-digit',
      timeZone: 'Europe/Minsk',
    }).format(createdAt),
  }
}

function mapWarning(row: {
  actions: string[] | null
  active: boolean
  createdAt?: string | Date
  description: string
  equipment: string
  eventTime: string
  id: string
  location: string
  resolvedAt?: string | Date | null
  severity: string
  title: string
  updatedAt?: string | Date
}) {
  return {
    actions: Array.isArray(row.actions) ? row.actions : [],
    active: row.active,
    createdAt: row.createdAt,
    description: row.description,
    equipment: row.equipment,
    id: row.id,
    location: row.location,
    resolvedAt: row.resolvedAt ?? null,
    severity: row.severity,
    time: row.eventTime,
    title: row.title,
    updatedAt: row.updatedAt,
  }
}

type NotificationSettingsRow = {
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

type WorkspaceSettingsRow = {
  alarmsAutoRefresh: boolean
  alarmsCloseConfirmation: string
  alarmsCriticalSound: boolean
  alarmsDefaultSort: string
  alarmsExpandTimeline: boolean
  repairsAutoFilterInProgress: boolean
  repairsCommentTemplate: string
  repairsHideCompletedOlderThanDays: number
  repairsNotificationScope: string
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

type NotificationRow = {
  id: string
  alarmId: string | null
  repairId: string | null
  title: string
  message: string
  priority: string
  notificationType: string
  status: string
  createdAt: Date | string
}

const alarmPriorityOptions = ['Критичная', 'Высокая', 'Средняя', 'Низкая'] as const
const alarmDefaultSortOptions = ['criticality', 'time', 'status'] as const
const alarmCloseConfirmationOptions = ['always', 'critical'] as const
const repairsNotifyBeforeOptions = [10, 20, 30] as const
const repairsNotificationScopeOptions = ['all', 'mine'] as const

function mapNotificationSettings(row: NotificationSettingsRow) {
  return {
    alarmPriorities: row.alarmPriorities,
    channelInApp: row.channelInApp,
    enabled: row.enabled,
    notifyAlarmUpdates: row.notifyAlarmUpdates,
    notifyAssignedRepairs: row.notifyAssignedRepairs,
    notifyAuditDeviceActions: row.notifyAuditDeviceActions,
    notifyNewAlarms: row.notifyNewAlarms,
    notifyRepairComments: row.notifyRepairComments,
    notifyRepairStatusChanges: row.notifyRepairStatusChanges,
    quietHoursEnabled: row.quietHoursEnabled,
    quietHoursEnd: normalizeRepairTime(row.quietHoursEnd),
    quietHoursStart: normalizeRepairTime(row.quietHoursStart),
    subscribedAlarmIds: row.subscribedAlarmIds,
    subscribedDeviceIds: row.subscribedDeviceIds,
  }
}

function parseBoolean(value: unknown, fallback: boolean) {
  return typeof value === 'boolean' ? value : fallback
}

function parseUuidArray(value: unknown) {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && /^[0-9a-f-]{36}$/i.test(item))
}

function parseAlarmPriorities(value: unknown) {
  if (!Array.isArray(value)) return ['Критичная', 'Высокая']
  const priorities = value.filter((item): item is string => alarmPriorityOptions.includes(item as typeof alarmPriorityOptions[number]))
  return priorities.length > 0 ? priorities : ['Критичная', 'Высокая']
}

function parseWorkDays(value: unknown) {
  if (!Array.isArray(value)) return [1, 2, 3, 4, 5]
  const days = value
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item >= 1 && item <= 7)
  return Array.from(new Set(days)).sort((a, b) => a - b)
}

function parseBoundedInteger(value: unknown, fallback: number, min: number, max: number) {
  const numberValue = Number(value)
  if (!Number.isInteger(numberValue)) return fallback
  return Math.min(max, Math.max(min, numberValue))
}

function parseNumberEnum<const Option extends number>(
  value: unknown,
  options: readonly Option[],
  fallback: Option,
) {
  const numberValue = Number(value)
  return options.includes(numberValue as Option) ? numberValue as Option : fallback
}

function parseStringEnum<const Option extends string>(
  value: unknown,
  options: readonly Option[],
  fallback: Option,
) {
  return typeof value === 'string' && options.includes(value as Option) ? value as Option : fallback
}

function parseQuietHoursTime(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback
  const normalized = normalizeRepairTime(value)
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(normalized) ? normalized : fallback
}

function mapWorkspaceSettings(row: WorkspaceSettingsRow) {
  return {
    alarmsAutoRefresh: row.alarmsAutoRefresh,
    alarmsCloseConfirmation: row.alarmsCloseConfirmation,
    alarmsCriticalSound: row.alarmsCriticalSound,
    alarmsDefaultSort: row.alarmsDefaultSort,
    alarmsExpandTimeline: row.alarmsExpandTimeline,
    repairsAutoFilterInProgress: row.repairsAutoFilterInProgress,
    repairsCommentTemplate: row.repairsCommentTemplate,
    repairsHideCompletedOlderThanDays: row.repairsHideCompletedOlderThanDays,
    repairsNotificationScope: row.repairsNotificationScope,
    repairsNotifyBeforeMinutes: row.repairsNotifyBeforeMinutes,
    repairsShowMineFirst: row.repairsShowMineFirst,
    repairsStartNotificationsEnabled: row.repairsStartNotificationsEnabled,
    shiftEnd: normalizeRepairTime(row.shiftEnd),
    shiftEventPriorities: row.shiftEventPriorities,
    shiftOnlyMyAlarms: row.shiftOnlyMyAlarms,
    shiftOnlyMyRepairs: row.shiftOnlyMyRepairs,
    shiftStart: normalizeRepairTime(row.shiftStart),
    workDays: row.workDays,
  }
}

function mapNotification(row: NotificationRow) {
  return {
    id: row.id,
    alarmId: row.alarmId,
    repairId: row.repairId,
    title: row.title,
    message: row.message,
    priority: row.priority,
    notificationType: row.notificationType,
    status: row.status,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
  }
}

function broadcastLogsChanged(scope: 'auth' | 'audit') {
  broadcastRealtime({ type: 'logs:changed', scope })
}

function broadcastAlarmDataChanged() {
  broadcastRealtime({ type: 'alarms:changed' })
  broadcastRealtime({ type: 'logs:changed', scope: 'audit' })
  broadcastRealtime({ type: 'system-events:changed' })
}

async function createConfiguredNotifications({
  alarmId = null,
  message,
  priority = 'Средняя',
  repairId = null,
  targetExecutorName = null,
  title,
  type,
}: {
  alarmId?: string | null
  message: string
  priority?: 'Критичная' | 'Высокая' | 'Средняя' | 'Низкая'
  repairId?: string | null
  targetExecutorName?: string | null
  title: string
  type: 'alarm_created' | 'alarm_updated' | 'alarm_priority_changed' | 'repair_assigned' | 'repair_status_changed' | 'repair_comment'
}) {
  const notifications = await db.query<NotificationRow & { userId: string }>(
    `
      insert into notifications (user_id, alarm_id, repair_id, type, title, message, priority)
      select
        u.id,
        $1::uuid,
        $2::uuid,
        $3,
        $4,
        $5,
        $6
      from users u
      join user_notification_settings s on s.user_id = u.id
      where s.enabled
        and s.channel_in_app
        and (
          not s.quiet_hours_enabled
          or case
            when s.quiet_hours_start <= s.quiet_hours_end then
              (now() at time zone 'Europe/Minsk')::time not between s.quiet_hours_start and s.quiet_hours_end
            else
              (now() at time zone 'Europe/Minsk')::time > s.quiet_hours_end
              and (now() at time zone 'Europe/Minsk')::time < s.quiet_hours_start
          end
        )
        and (
          ($3 = 'alarm_created' and s.notify_new_alarms and $6 = any(s.alarm_priorities))
          or ($3 in ('alarm_updated', 'alarm_priority_changed') and s.notify_alarm_updates and $6 = any(s.alarm_priorities))
          or (
            $3 = 'repair_assigned'
            and s.notify_assigned_repairs
            and (
              $7::text is null
              or u.full_name = $7::text
              or split_part(u.full_name, ' ', 1) || ' ' || left(split_part(u.full_name, ' ', 2), 1) || '.' || left(split_part(u.full_name, ' ', 3), 1) || '.' = $7::text
            )
          )
          or (
            $3 = 'repair_status_changed'
            and s.notify_repair_status_changes
            and (
              $7::text is null
              or u.full_name = $7::text
              or split_part(u.full_name, ' ', 1) || ' ' || left(split_part(u.full_name, ' ', 2), 1) || '.' || left(split_part(u.full_name, ' ', 3), 1) || '.' = $7::text
            )
          )
          or (
            $3 = 'repair_comment'
            and s.notify_repair_comments
            and (
              $7::text is null
              or u.full_name = $7::text
              or split_part(u.full_name, ' ', 1) || ' ' || left(split_part(u.full_name, ' ', 2), 1) || '.' || left(split_part(u.full_name, ' ', 3), 1) || '.' = $7::text
            )
          )
        )
      returning
        user_id as "userId",
        id,
        alarm_id as "alarmId",
        repair_id as "repairId",
        title,
        message,
        priority,
        type as "notificationType",
        status,
        created_at as "createdAt"
    `,
    [alarmId, repairId, type, title, message, priority, targetExecutorName],
  )

  await Promise.all(notifications.rows.map(async (notification) => {
    const unread = await db.query<{ count: string }>(
      `select count(*)::text as count from notifications where user_id = $1 and status = 'unread'`,
      [notification.userId],
    )

    broadcastRealtimeToUser(notification.userId, {
      type: 'notifications:new',
      notification: mapNotification(notification),
      unreadCount: Number(unread.rows[0]?.count ?? 0),
      userId: notification.userId,
    })
  }))
}

async function writeAuthLog({
  action,
  denialReason = null,
  denialReasonCode = null,
  email,
  ipAddress,
  message,
  status = 'success',
  userId = null,
}: {
  action: 'login' | 'logout' | 'register'
  denialReason?: string | null
  denialReasonCode?: string | null
  email: string
  ipAddress: string
  message: string
  status?: 'success' | 'error'
  userId?: string | null
}) {
  await db.query(
    `
      insert into logs (
        user_id,
        actor_login,
        entity_type,
        action,
        message,
        object_name,
        ip_address,
        status,
        severity,
        denial_reason,
        denial_reason_code,
        scope,
        created_at
      )
      values ($1, $2, 'auth', $3, $4, 'Аккаунт', $5, $6, $7, $8, $9, 'auth', now())
    `,
    [
      userId,
      email,
      action,
      message,
      ipAddress,
      status,
      status === 'error' ? 'warning' : 'info',
      denialReason,
      denialReasonCode,
    ],
  )
  broadcastLogsChanged('auth')
}

apiRouter.post('/auth/register', async (req, res, next) => {
  try {
    const { fullName, email, password, roleName = 'Не определено' } = req.body as {
      fullName?: string
      email?: string
      password?: string
      roleName?: string
    }

    if (!fullName?.trim() || !email?.trim() || !password) {
      res.status(400).json({ message: 'Укажите имя, email и пароль' })
      return
    }

    const settings = await getSecuritySettings()
    const normalizedEmail = email.trim().toLowerCase()
    const emailErrors = validateEmailPolicy(normalizedEmail, settings)
    if (emailErrors.length > 0) {
      res.status(400).json({ message: emailErrors.join('. ') })
      return
    }

    const passwordErrors = validatePasswordPolicy(password, settings)
    if (passwordErrors.length > 0) {
      res.status(400).json({ message: passwordErrors.join('. ') })
      return
    }

    const result = await db.query<{ id: string; fullName: string; email: string; position: string }>(
      `
        with selected_role as (
          select id, name from roles where name = $4 limit 1
        )
        insert into users (full_name, email, password_hash, role_id, status, last_login_at)
        values (
          $1,
          lower($2),
          crypt($3, gen_salt('bf')),
          (select id from selected_role),
          'active',
          now()
        )
        returning
          id,
          avatar_url as "avatarUrl",
          full_name as "fullName",
          email,
          coalesce((select name from selected_role), 'Пользователь') as "position"
      `,
      [fullName.trim(), normalizedEmail, password, roleName],
    )

    const user = result.rows[0]
    const token = await createSession(user.id, req)
    setAuthCookie(res, token)
    await writeAuthLog({
      action: 'register',
      email: user.email,
      ipAddress: getClientIp(req),
      message: 'Зарегистрировался',
      userId: user.id,
    })
    broadcastRealtime({ type: 'auth:changed', userId: user.id })
    res.status(201).json({ user: mapUser(user) })
  } catch (error: unknown) {
    if ((error as { code?: string }).code === '23505') {
      res.status(409).json({ message: 'Пользователь с таким email уже существует' })
      return
    }

    next(error)
  }
})

apiRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { login, password } = req.body as { login?: string; password?: string }

    if (!login?.trim() || !password) {
      res.status(400).json({ message: 'Укажите email и пароль' })
      return
    }

    const settings = await getSecuritySettings()
    const email = login.trim().toLowerCase()
    const ipAddress = getClientIp(req)

    await db.query(
      'delete from auth_ip_blocks where lower(email) = lower($1) and blocked_until <= now()',
      [email],
    )

    const block = await db.query<{ blockedUntil: string; reason: string | null }>(
      `
        select
          blocked_until as "blockedUntil",
          reason
        from auth_ip_blocks
        where lower(email) = lower($1)
          and blocked_until > now()
        order by created_at desc
        limit 1
      `,
      [email],
    )

    if (block.rows[0]) {
      const denialReason = mapTemporaryBlockReason(block.rows[0].reason)

      await writeAuthLog({
        action: 'login',
        denialReason,
        denialReasonCode: block.rows[0].reason ?? 'temporary_block',
        email,
        ipAddress,
        message: 'Вход временно заблокирован',
        status: 'error',
      })
      res.status(423).json({
        blockedUntil: block.rows[0].blockedUntil,
        message: `Вход временно заблокирован. Причина: ${denialReason}`,
        reason: block.rows[0].reason,
      })
      return
    }

    const blockedAccount = await db.query<{ id: string }>(
      `
        select id
        from users
        where lower(email) = lower($1)
          and password_hash = crypt($2, password_hash)
          and status = 'blocked'
        limit 1
      `,
      [email, password],
    )

    if (blockedAccount.rows[0]) {
      await writeAuthLog({
        action: 'login',
        denialReason: 'Аккаунт заблокирован администратором',
        denialReasonCode: 'account_blocked_by_admin',
        email,
        ipAddress,
        message: 'Попытка входа в заблокированный аккаунт',
        status: 'error',
        userId: blockedAccount.rows[0].id,
      })
      res.status(403).json({ message: 'Этот аккаунт заблокирован администратором' })
      return
    }

    const result = await db.query<{ id: string; fullName: string; email: string; position: string }>(
      `
        select
          u.id,
          u.avatar_url as "avatarUrl",
          u.full_name as "fullName",
          u.email,
          coalesce(r.name, 'Пользователь') as "position"
        from users u
        left join roles r on r.id = u.role_id
        where lower(u.email) = lower($1)
          and u.password_hash = crypt($2, u.password_hash)
          and u.status <> 'blocked'
        limit 1
      `,
      [email, password],
    )

    const user = result.rows[0]
    if (!user) {
      const attempts = await db.query<{ attempts: number }>(
        `
          insert into auth_failed_attempts (ip_address, email, attempts, last_attempt_at)
          values ($1, $2, 1, now())
          on conflict (ip_address, email) do update
          set attempts = auth_failed_attempts.attempts + 1,
              last_attempt_at = now()
          returning attempts
        `,
        [ipAddress, email],
      )

      if (attempts.rows[0]?.attempts >= settings.failedAttemptsLimit) {
        await db.query(
          `
            insert into auth_ip_blocks (user_id, ip_address, email, reason, blocked_until)
            values (
              (select id from users where lower(email) = lower($2) limit 1),
              $1,
              $2,
              'failed_attempts',
              now() + ($3::text || ' minutes')::interval
            )
          `,
          [ipAddress, email, String(settings.lockoutDurationMinutes)],
        )
        await db.query('delete from auth_failed_attempts where ip_address = $1 and email = $2', [ipAddress, email])
      }

      await writeAuthLog({
        action: 'login',
        denialReason:
          attempts.rows[0]?.attempts >= settings.failedAttemptsLimit
            ? 'Превышен лимит неверных попыток входа'
            : 'Неверный email или пароль',
        denialReasonCode:
          attempts.rows[0]?.attempts >= settings.failedAttemptsLimit
            ? 'invalid_password_attempts'
            : 'invalid_credentials',
        email,
        ipAddress,
        message:
          attempts.rows[0]?.attempts >= settings.failedAttemptsLimit
            ? 'Превышен лимит неверных попыток входа'
            : 'Неуспешная попытка входа',
        status: 'error',
      })
      res.status(401).json({ message: 'Неверный email или пароль' })
      return
    }

    if (user.position !== 'Администратор') {
      await db.query(
        `
          delete from user_sessions
          where user_id = $1
            and (
              expires_at <= now()
              or last_seen_at <= now() - ($2::text || ' minutes')::interval
            )
        `,
        [user.id, String(settings.sessionIdleTimeoutMinutes)],
      )

      const activeSessions = await db.query<{ count: string }>(
        `
          select count(*)::text as count
          from user_sessions
          where user_id = $1
            and expires_at > now()
            and last_seen_at > now() - ($2::text || ' minutes')::interval
        `,
        [user.id, String(settings.sessionIdleTimeoutMinutes)],
      )

      if (Number(activeSessions.rows[0]?.count ?? 0) >= settings.maxParallelSessions) {
        await writeAuthLog({
          action: 'login',
          denialReason: 'Превышен лимит параллельных сессий',
          denialReasonCode: 'session_limit_exceeded',
          email,
          ipAddress,
          message: 'Превышен лимит сессий',
          status: 'error',
          userId: user.id,
        })
        res.status(429).json({ message: 'Превышен лимит сессий' })
        return
      }
    }

    await db.query('delete from auth_failed_attempts where ip_address = $1 and email = $2', [ipAddress, email])
    await db.query('update users set last_login_at = now(), updated_at = now() where id = $1', [user.id])
    const token = await createSession(user.id, req)
    setAuthCookie(res, token)
    await writeAuthLog({
      action: 'login',
      email: user.email,
      ipAddress,
      message: 'Вошел в аккаунт',
      userId: user.id,
    })
    broadcastRealtime({ type: 'auth:changed', userId: user.id })
    res.json({ user: mapUser(user) })
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: mapUser(req.authUser!) })
})

apiRouter.get('/auth/session-policy', requireAuth, async (req, res, next) => {
  try {
    const settings = await getSecuritySettings()

    res.json({
      isIdleTimeoutEnabled: req.authUser?.position !== 'Администратор',
      timeoutMinutes: settings.sessionIdleTimeoutMinutes,
    })
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/auth/logout', async (req, res, next) => {
  try {
    const session = await getSessionContext(req)
    await destroySession(req)
    clearAuthCookie(res)
    if (session) {
      await writeAuthLog({
        action: 'logout',
        email: session.email,
        ipAddress: getClientIp(req),
        message: 'Вышел из аккаунта',
        userId: session.id,
      })
      broadcastRealtime({ type: 'auth:changed', userId: session.id })
    }
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/auth/idle-timeout', async (req, res, next) => {
  try {
    const session = await getSessionContext(req)

    if (!session) {
      clearAuthCookie(res)
      res.status(204).end()
      return
    }

    const settings = await getSecuritySettings()

    if (session.position !== 'Администратор') {
      await db.query(
        `
          insert into auth_ip_blocks (user_id, ip_address, email, reason, blocked_until)
          values ($1, $2, $3, 'idle_timeout', now() + ($4::text || ' minutes')::interval)
        `,
        [session.id, getClientIp(req), session.email, String(settings.lockoutDurationMinutes)],
      )
    }

    await destroySession(req)
    clearAuthCookie(res)
    broadcastRealtime({ type: 'auth:changed', reason: 'idle_timeout', userId: session.id })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.use(requireAuth)

apiRouter.get('/profile', async (req, res, next) => {
  try {
    const result = await db.query(
      `
        select
          u.id,
          u.avatar_url as "avatarUrl",
          u.full_name as "fullName",
          u.email,
          coalesce(r.name, 'Не определено') as "roleName",
          coalesce(r.description, '') as "roleDescription",
          coalesce(r.permissions, '{}'::jsonb) as permissions
        from users u
        left join roles r on r.id = u.role_id
        where u.id = $1
        limit 1
      `,
      [req.authUser!.id],
    )

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Профиль не найден' })
      return
    }

    res.json(result.rows[0])
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/profile/notification-settings', async (req, res, next) => {
  try {
    const result = await db.query<NotificationSettingsRow>(
      `
        insert into user_notification_settings (user_id)
        values ($1)
        on conflict (user_id) do update
        set user_id = excluded.user_id
        returning
          enabled,
          alarm_priorities as "alarmPriorities",
          notify_new_alarms as "notifyNewAlarms",
          notify_alarm_updates as "notifyAlarmUpdates",
          notify_assigned_repairs as "notifyAssignedRepairs",
          notify_repair_comments as "notifyRepairComments",
          notify_repair_status_changes as "notifyRepairStatusChanges",
          notify_audit_device_actions as "notifyAuditDeviceActions",
          quiet_hours_enabled as "quietHoursEnabled",
          quiet_hours_start as "quietHoursStart",
          quiet_hours_end as "quietHoursEnd",
          channel_in_app as "channelInApp",
          subscribed_alarm_ids as "subscribedAlarmIds",
          subscribed_device_ids as "subscribedDeviceIds"
      `,
      [req.authUser!.id],
    )

    res.json(mapNotificationSettings(result.rows[0]))
  } catch (error) {
    next(error)
  }
})

apiRouter.put('/profile/notification-settings', async (req, res, next) => {
  try {
    const payload = req.body as Record<string, unknown>
    const settings = {
      alarmPriorities: parseAlarmPriorities(payload.alarmPriorities),
      channelInApp: parseBoolean(payload.channelInApp, true),
      enabled: parseBoolean(payload.enabled, true),
      notifyAlarmUpdates: parseBoolean(payload.notifyAlarmUpdates, true),
      notifyAssignedRepairs: parseBoolean(payload.notifyAssignedRepairs, true),
      notifyAuditDeviceActions: parseBoolean(payload.notifyAuditDeviceActions, false),
      notifyNewAlarms: parseBoolean(payload.notifyNewAlarms, true),
      notifyRepairComments: parseBoolean(payload.notifyRepairComments, true),
      notifyRepairStatusChanges: parseBoolean(payload.notifyRepairStatusChanges, true),
      quietHoursEnabled: parseBoolean(payload.quietHoursEnabled, false),
      quietHoursEnd: parseQuietHoursTime(payload.quietHoursEnd, '07:00'),
      quietHoursStart: parseQuietHoursTime(payload.quietHoursStart, '22:00'),
      subscribedAlarmIds: parseUuidArray(payload.subscribedAlarmIds),
      subscribedDeviceIds: parseUuidArray(payload.subscribedDeviceIds),
    }

    const result = await db.query<NotificationSettingsRow>(
      `
        insert into user_notification_settings (
          user_id,
          enabled,
          alarm_priorities,
          notify_new_alarms,
          notify_alarm_updates,
          notify_assigned_repairs,
          notify_repair_comments,
          notify_repair_status_changes,
          notify_audit_device_actions,
          quiet_hours_enabled,
          quiet_hours_start,
          quiet_hours_end,
          channel_in_app,
          subscribed_alarm_ids,
          subscribed_device_ids
        )
        values ($1, $2, $3::text[], $4, $5, $6, $7, $8, $9, $10, $11::time, $12::time, $13, $14::uuid[], $15::uuid[])
        on conflict (user_id) do update
        set enabled = excluded.enabled,
            alarm_priorities = excluded.alarm_priorities,
            notify_new_alarms = excluded.notify_new_alarms,
            notify_alarm_updates = excluded.notify_alarm_updates,
            notify_assigned_repairs = excluded.notify_assigned_repairs,
            notify_repair_comments = excluded.notify_repair_comments,
            notify_repair_status_changes = excluded.notify_repair_status_changes,
            notify_audit_device_actions = excluded.notify_audit_device_actions,
            quiet_hours_enabled = excluded.quiet_hours_enabled,
            quiet_hours_start = excluded.quiet_hours_start,
            quiet_hours_end = excluded.quiet_hours_end,
            channel_in_app = excluded.channel_in_app,
            subscribed_alarm_ids = excluded.subscribed_alarm_ids,
            subscribed_device_ids = excluded.subscribed_device_ids,
            updated_at = now()
        returning
          enabled,
          alarm_priorities as "alarmPriorities",
          notify_new_alarms as "notifyNewAlarms",
          notify_alarm_updates as "notifyAlarmUpdates",
          notify_assigned_repairs as "notifyAssignedRepairs",
          notify_repair_comments as "notifyRepairComments",
          notify_repair_status_changes as "notifyRepairStatusChanges",
          notify_audit_device_actions as "notifyAuditDeviceActions",
          quiet_hours_enabled as "quietHoursEnabled",
          quiet_hours_start as "quietHoursStart",
          quiet_hours_end as "quietHoursEnd",
          channel_in_app as "channelInApp",
          subscribed_alarm_ids as "subscribedAlarmIds",
          subscribed_device_ids as "subscribedDeviceIds"
      `,
      [
        req.authUser!.id,
        settings.enabled,
        settings.alarmPriorities,
        settings.notifyNewAlarms,
        settings.notifyAlarmUpdates,
        settings.notifyAssignedRepairs,
        settings.notifyRepairComments,
        settings.notifyRepairStatusChanges,
        settings.notifyAuditDeviceActions,
        settings.quietHoursEnabled,
        settings.quietHoursStart,
        settings.quietHoursEnd,
        settings.channelInApp,
        settings.subscribedAlarmIds,
        settings.subscribedDeviceIds,
      ],
    )

    await writeAuthLog({
      action: 'login',
      email: req.authUser!.email,
      ipAddress: getClientIp(req),
      message: 'Обновил настройки уведомлений',
      userId: req.authUser!.id,
    })
    res.json(mapNotificationSettings(result.rows[0]))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/profile/notifications', async (req, res, next) => {
  try {
    const limit = Math.min(30, Math.max(1, Number(req.query.limit ?? 10) || 10))
    const result = await db.query<NotificationRow>(
      `
        select
          id,
          alarm_id as "alarmId",
          repair_id as "repairId",
          title,
          message,
          priority,
          type as "notificationType",
          status,
          created_at as "createdAt"
        from notifications
        where user_id = $1
        order by created_at desc
        limit $2
      `,
      [req.authUser!.id, limit],
    )
    const unread = await db.query<{ count: string }>(
      `select count(*)::text as count from notifications where user_id = $1 and status = 'unread'`,
      [req.authUser!.id],
    )

    res.json({
      items: result.rows.map(mapNotification),
      unreadCount: Number(unread.rows[0]?.count ?? 0),
    })
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/profile/notifications/read', async (req, res, next) => {
  try {
    await db.query(
      `
        update notifications
        set status = 'read',
            read_at = coalesce(read_at, now())
        where user_id = $1
          and status = 'unread'
      `,
      [req.authUser!.id],
    )

    res.json({ unreadCount: 0 })
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/profile/workspace-settings', async (req, res, next) => {
  try {
    const result = await db.query<WorkspaceSettingsRow>(
      `
        insert into user_workspace_settings (user_id)
        values ($1)
        on conflict (user_id) do update
        set user_id = excluded.user_id
        returning
          shift_start as "shiftStart",
          shift_end as "shiftEnd",
          work_days as "workDays",
          shift_event_priorities as "shiftEventPriorities",
          shift_only_my_repairs as "shiftOnlyMyRepairs",
          shift_only_my_alarms as "shiftOnlyMyAlarms",
          repairs_show_mine_first as "repairsShowMineFirst",
          repairs_auto_filter_in_progress as "repairsAutoFilterInProgress",
          repairs_hide_completed_older_than_days as "repairsHideCompletedOlderThanDays",
          repairs_comment_template as "repairsCommentTemplate",
          repairs_start_notifications_enabled as "repairsStartNotificationsEnabled",
          repairs_notify_before_minutes as "repairsNotifyBeforeMinutes",
          repairs_notification_scope as "repairsNotificationScope",
          alarms_default_sort as "alarmsDefaultSort",
          alarms_auto_refresh as "alarmsAutoRefresh",
          alarms_critical_sound as "alarmsCriticalSound",
          alarms_close_confirmation as "alarmsCloseConfirmation",
          alarms_expand_timeline as "alarmsExpandTimeline"
      `,
      [req.authUser!.id],
    )

    res.json(mapWorkspaceSettings(result.rows[0]))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/profile/repairs', async (req, res, next) => {
  try {
    const result = await db.query(
      `
        select
          id,
          substation,
          equipment,
          repair_type as "repairType",
          planned_date as "plannedDate",
          start_time as "startTime",
          end_time as "endTime",
          duration_label as "durationLabel",
          priority,
          reason,
          impact,
          status,
          executor_name as "executorName",
          (
            select count(*)::int
            from repair_comments rc
            where rc.repair_id = repairs.id
          ) as "commentsCount"
        from repairs
        where executor_name in ($1, $2)
        order by
          case status
            when 'in-progress' then 1
            when 'planned' then 2
            else 3
          end,
          planned_date,
          start_time
      `,
      [req.authUser!.fullName, formatShortName(req.authUser!.fullName)],
    )

    res.json(result.rows.map(mapRepair))
  } catch (error) {
    next(error)
  }
})

apiRouter.put('/profile/workspace-settings', async (req, res, next) => {
  try {
    const payload = req.body as Record<string, unknown>
    const settings = {
      alarmsAutoRefresh: parseBoolean(payload.alarmsAutoRefresh, true),
      alarmsCloseConfirmation: parseStringEnum(payload.alarmsCloseConfirmation, alarmCloseConfirmationOptions, 'critical'),
      alarmsCriticalSound: parseBoolean(payload.alarmsCriticalSound, true),
      alarmsDefaultSort: parseStringEnum(payload.alarmsDefaultSort, alarmDefaultSortOptions, 'criticality'),
      alarmsExpandTimeline: parseBoolean(payload.alarmsExpandTimeline, false),
      repairsAutoFilterInProgress: parseBoolean(payload.repairsAutoFilterInProgress, false),
      repairsCommentTemplate: typeof payload.repairsCommentTemplate === 'string' ? payload.repairsCommentTemplate.slice(0, 1000) : '',
      repairsHideCompletedOlderThanDays: parseBoundedInteger(payload.repairsHideCompletedOlderThanDays, 30, 0, 365),
      repairsNotificationScope: parseStringEnum(payload.repairsNotificationScope, repairsNotificationScopeOptions, 'mine'),
      repairsNotifyBeforeMinutes: parseNumberEnum(payload.repairsNotifyBeforeMinutes, repairsNotifyBeforeOptions, 10),
      repairsShowMineFirst: parseBoolean(payload.repairsShowMineFirst, true),
      repairsStartNotificationsEnabled: parseBoolean(payload.repairsStartNotificationsEnabled, false),
      shiftEnd: parseQuietHoursTime(payload.shiftEnd, '20:00'),
      shiftEventPriorities: parseAlarmPriorities(payload.shiftEventPriorities),
      shiftOnlyMyAlarms: parseBoolean(payload.shiftOnlyMyAlarms, false),
      shiftOnlyMyRepairs: parseBoolean(payload.shiftOnlyMyRepairs, false),
      shiftStart: parseQuietHoursTime(payload.shiftStart, '08:00'),
      workDays: parseWorkDays(payload.workDays),
    }

    const result = await db.query<WorkspaceSettingsRow>(
      `
        insert into user_workspace_settings (
          user_id,
          shift_start,
          shift_end,
          work_days,
          shift_event_priorities,
          shift_only_my_repairs,
          shift_only_my_alarms,
          repairs_show_mine_first,
          repairs_auto_filter_in_progress,
          repairs_hide_completed_older_than_days,
          repairs_comment_template,
          repairs_start_notifications_enabled,
          repairs_notify_before_minutes,
          repairs_notification_scope,
          alarms_default_sort,
          alarms_auto_refresh,
          alarms_critical_sound,
          alarms_close_confirmation,
          alarms_expand_timeline
        )
        values (
          $1,
          $2::time,
          $3::time,
          $4::smallint[],
          $5::text[],
          $6,
          $7,
          $8,
          $9,
          $10,
          $11,
          $12,
          $13,
          $14,
          $15,
          $16,
          $17,
          $18,
          $19
        )
        on conflict (user_id) do update
        set shift_start = excluded.shift_start,
            shift_end = excluded.shift_end,
            work_days = excluded.work_days,
            shift_event_priorities = excluded.shift_event_priorities,
            shift_only_my_repairs = excluded.shift_only_my_repairs,
            shift_only_my_alarms = excluded.shift_only_my_alarms,
            repairs_show_mine_first = excluded.repairs_show_mine_first,
            repairs_auto_filter_in_progress = excluded.repairs_auto_filter_in_progress,
            repairs_hide_completed_older_than_days = excluded.repairs_hide_completed_older_than_days,
            repairs_comment_template = excluded.repairs_comment_template,
            repairs_start_notifications_enabled = excluded.repairs_start_notifications_enabled,
            repairs_notify_before_minutes = excluded.repairs_notify_before_minutes,
            repairs_notification_scope = excluded.repairs_notification_scope,
            alarms_default_sort = excluded.alarms_default_sort,
            alarms_auto_refresh = excluded.alarms_auto_refresh,
            alarms_critical_sound = excluded.alarms_critical_sound,
            alarms_close_confirmation = excluded.alarms_close_confirmation,
            alarms_expand_timeline = excluded.alarms_expand_timeline,
            updated_at = now()
        returning
          shift_start as "shiftStart",
          shift_end as "shiftEnd",
          work_days as "workDays",
          shift_event_priorities as "shiftEventPriorities",
          shift_only_my_repairs as "shiftOnlyMyRepairs",
          shift_only_my_alarms as "shiftOnlyMyAlarms",
          repairs_show_mine_first as "repairsShowMineFirst",
          repairs_auto_filter_in_progress as "repairsAutoFilterInProgress",
          repairs_hide_completed_older_than_days as "repairsHideCompletedOlderThanDays",
          repairs_comment_template as "repairsCommentTemplate",
          repairs_start_notifications_enabled as "repairsStartNotificationsEnabled",
          repairs_notify_before_minutes as "repairsNotifyBeforeMinutes",
          repairs_notification_scope as "repairsNotificationScope",
          alarms_default_sort as "alarmsDefaultSort",
          alarms_auto_refresh as "alarmsAutoRefresh",
          alarms_critical_sound as "alarmsCriticalSound",
          alarms_close_confirmation as "alarmsCloseConfirmation",
          alarms_expand_timeline as "alarmsExpandTimeline"
      `,
      [
        req.authUser!.id,
        settings.shiftStart,
        settings.shiftEnd,
        settings.workDays,
        settings.shiftEventPriorities,
        settings.shiftOnlyMyRepairs,
        settings.shiftOnlyMyAlarms,
        settings.repairsShowMineFirst,
        settings.repairsAutoFilterInProgress,
        settings.repairsHideCompletedOlderThanDays,
        settings.repairsCommentTemplate,
        settings.repairsStartNotificationsEnabled,
        settings.repairsNotifyBeforeMinutes,
        settings.repairsNotificationScope,
        settings.alarmsDefaultSort,
        settings.alarmsAutoRefresh,
        settings.alarmsCriticalSound,
        settings.alarmsCloseConfirmation,
        settings.alarmsExpandTimeline,
      ],
    )

    await writeAuthLog({
      action: 'login',
      email: req.authUser!.email,
      ipAddress: getClientIp(req),
      message: 'Обновил рабочие настройки',
      userId: req.authUser!.id,
    })
    res.json(mapWorkspaceSettings(result.rows[0]))
  } catch (error) {
    next(error)
  }
})

apiRouter.patch('/profile', async (req, res, next) => {
  try {
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : ''
    const avatarUrl = typeof req.body.avatarUrl === 'string' ? req.body.avatarUrl : null

    if (!fullName) {
      res.status(400).json({ message: 'Укажите имя пользователя' })
      return
    }

    if (avatarUrl && avatarUrl.length > 3_000_000) {
      res.status(400).json({ message: 'Изображение аватара слишком большое' })
      return
    }

    const result = await db.query(
      `
        update users
        set full_name = $2,
            avatar_url = $3,
            updated_at = now()
        where id = $1
        returning id, avatar_url as "avatarUrl", full_name as "fullName", email
      `,
      [req.authUser!.id, fullName, avatarUrl],
    )

    await writeAuthLog({
      action: 'login',
      email: req.authUser!.email,
      ipAddress: getClientIp(req),
      message: avatarUrl ? 'Обновил профиль и аватар' : 'Обновил профиль',
      userId: req.authUser!.id,
    })
    broadcastRealtime({ type: 'auth:changed', userId: req.authUser!.id })
    res.json({ user: mapUser({ ...result.rows[0], position: req.authUser!.position }) })
  } catch (error) {
    next(error)
  }
})

apiRouter.patch('/profile/password', async (req, res, next) => {
  try {
    const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : ''
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : ''

    if (!currentPassword || !newPassword) {
      res.status(400).json({ message: 'Укажите текущий и новый пароль' })
      return
    }

    const passwordCheck = await db.query<{ id: string }>(
      `
        select id
        from users
        where id = $1
          and password_hash = crypt($2, password_hash)
        limit 1
      `,
      [req.authUser!.id, currentPassword],
    )

    if (!passwordCheck.rows[0]) {
      res.status(400).json({ message: 'Текущий пароль указан неверно' })
      return
    }

    const settings = await getSecuritySettings()
    const passwordErrors = validatePasswordPolicy(newPassword, settings)

    if (passwordErrors.length > 0) {
      res.status(400).json({ message: passwordErrors.join('. ') })
      return
    }

    await db.query(
      `
        update users
        set password_hash = crypt($2, gen_salt('bf')),
            password_changed_at = now(),
            updated_at = now()
        where id = $1
      `,
      [req.authUser!.id, newPassword],
    )

    await writeAuthLog({
      action: 'login',
      email: req.authUser!.email,
      ipAddress: getClientIp(req),
      message: 'Изменил пароль',
      userId: req.authUser!.id,
    })
    broadcastRealtime({ type: 'auth:changed', userId: req.authUser!.id })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/repairs', async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        id,
        substation,
        equipment,
        repair_type as "repairType",
        planned_date as "plannedDate",
        start_time as "startTime",
        end_time as "endTime",
        duration_label as "durationLabel",
        priority,
        reason,
        impact,
        status,
        executor_name as "executorName",
        (
          select count(*)::int
          from repair_comments rc
          where rc.repair_id = repairs.id
        ) as "commentsCount"
      from repairs
      order by
        case status
          when 'planned' then 1
          when 'in-progress' then 2
          when 'completed' then 3
          else 4
        end,
        planned_date,
        start_time
    `)

    res.json(result.rows.map(mapRepair))
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/repairs', async (req, res, next) => {
  try {
    const {
      date,
      equipment,
      impact,
      priority,
      reason,
      repairType,
      status = 'planned',
      substation,
      time,
    } = req.body as {
      date?: string
      equipment?: string
      impact?: string
      priority?: string
      reason?: string
      repairType?: string
      status?: string
      substation?: string
      time?: string
    }

    const [startTime = '', endTime = ''] = String(time ?? '').split('-').map(normalizeRepairTime)
    const plannedDate = normalizeRepairDate(date)

    if (!substation?.trim() || !equipment?.trim() || !repairType?.trim() || !plannedDate || !startTime || !endTime || !reason?.trim() || !impact?.trim()) {
      res.status(400).json({ message: 'Заполните все обязательные поля ремонта' })
      return
    }

    const result = await db.query(
      `
        insert into repairs (
          external_key,
          substation,
          equipment,
          repair_type,
          planned_date,
          start_time,
          end_time,
          duration_label,
          priority,
          reason,
          impact,
          status,
          created_by,
          updated_by
        )
        values (
          gen_random_uuid()::text,
          $1,
          $2,
          $3,
          $4::date,
          $5::time,
          $6::time,
          $7,
          $8,
          $9,
          $10,
          $11,
          $12,
          $12
        )
        returning
          id,
          substation,
          equipment,
          repair_type as "repairType",
          planned_date as "plannedDate",
          start_time as "startTime",
          end_time as "endTime",
          duration_label as "durationLabel",
          priority,
          reason,
          impact,
          status,
          executor_name as "executorName",
          0 as "commentsCount"
      `,
      [
        substation.trim(),
        equipment.trim(),
        repairType.trim(),
        plannedDate,
        startTime,
        endTime,
        calculateDurationLabel(startTime, endTime),
        priority ?? 'Средний',
        reason.trim(),
        impact.trim(),
        status,
        req.authUser!.id,
      ],
    )

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'repair', $3::uuid, 'Создание ремонта', 'Ремонт создан', $4, $5, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, result.rows[0].id, `${equipment.trim()} (${substation.trim()})`, getClientIp(req)],
    )
    broadcastRealtime({ type: 'repairs:changed' })
    broadcastLogsChanged('audit')
    res.status(201).json(mapRepair(result.rows[0]))
  } catch (error) {
    next(error)
  }
})

apiRouter.put('/repairs/:id', async (req, res, next) => {
  try {
    const {
      date,
      equipment,
      impact,
      priority,
      reason,
      repairType,
      status = 'planned',
      substation,
      time,
    } = req.body as {
      date?: string
      equipment?: string
      impact?: string
      priority?: string
      reason?: string
      repairType?: string
      status?: string
      substation?: string
      time?: string
    }

    const [startTime = '', endTime = ''] = String(time ?? '').split('-').map(normalizeRepairTime)
    const plannedDate = normalizeRepairDate(date)

    if (!substation?.trim() || !equipment?.trim() || !repairType?.trim() || !plannedDate || !startTime || !endTime || !reason?.trim() || !impact?.trim()) {
      res.status(400).json({ message: 'Заполните все обязательные поля ремонта' })
      return
    }

    const previousRepair = await db.query<{ status: string }>(
      'select status from repairs where id = $1 limit 1',
      [req.params.id],
    )

    const result = await db.query(
      `
        update repairs
        set substation = $2,
            equipment = $3,
            repair_type = $4,
            planned_date = $5::date,
            start_time = $6::time,
            end_time = $7::time,
            duration_label = $8,
            priority = $9,
            reason = $10,
            impact = $11,
            status = $12,
            updated_by = $13,
            executor_name = case
              when $12 = 'in-progress' then $14
              when $12 = 'planned' then null
              else executor_name
            end,
            updated_at = now()
        where id = $1
        returning
          id,
          substation,
          equipment,
          repair_type as "repairType",
          planned_date as "plannedDate",
          start_time as "startTime",
          end_time as "endTime",
          duration_label as "durationLabel",
          priority,
          reason,
          impact,
          status,
          executor_name as "executorName",
          (
            select count(*)::int
            from repair_comments rc
            where rc.repair_id = repairs.id
          ) as "commentsCount"
      `,
      [
        req.params.id,
        substation.trim(),
        equipment.trim(),
        repairType.trim(),
        plannedDate,
        startTime,
        endTime,
        calculateDurationLabel(startTime, endTime),
        priority ?? 'Средний',
        reason.trim(),
        impact.trim(),
        status,
        req.authUser!.id,
        formatShortName(req.authUser!.fullName),
      ],
    )

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Ремонт не найден' })
      return
    }

    const previousStatus = previousRepair.rows[0]?.status
    const statusChanged = previousStatus !== result.rows[0].status
    const action = statusChanged && result.rows[0].status === 'in-progress'
      ? 'Подтверждение ремонта'
      : statusChanged && result.rows[0].status === 'planned'
        ? 'Возврат ремонта в план'
        : statusChanged && result.rows[0].status === 'completed'
          ? 'Завершение ремонта'
          : 'Изменение ремонта'

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, details, created_at)
        values ($1, $2, 'repair', $3::uuid, $4, $5, $6, $7, 'success', 'info', 'audit', $8::jsonb, now())
      `,
      [
        req.authUser!.id,
        req.authUser!.email,
        req.params.id,
        action,
        statusChanged ? 'Статус ремонта изменен' : 'Ремонт изменен',
        `${equipment.trim()} (${substation.trim()})`,
        getClientIp(req),
        JSON.stringify({ previousStatus: previousStatus ?? null, status: result.rows[0].status }),
      ],
    )
    if (statusChanged && result.rows[0].status === 'in-progress') {
      await createConfiguredNotifications({
        message: `Вы взяли в работу ремонт ${result.rows[0].equipment} (${result.rows[0].substation}).`,
        priority: result.rows[0].priority === 'Критический' ? 'Критичная' : result.rows[0].priority === 'Высокий' ? 'Высокая' : result.rows[0].priority === 'Низкий' ? 'Низкая' : 'Средняя',
        repairId: result.rows[0].id,
        targetExecutorName: result.rows[0].executorName,
        title: 'Ремонт назначен',
        type: 'repair_assigned',
      })
    } else if (statusChanged) {
      await createConfiguredNotifications({
        message: `Статус ремонта ${result.rows[0].equipment} (${result.rows[0].substation}) изменен.`,
        priority: result.rows[0].priority === 'Критический' ? 'Критичная' : result.rows[0].priority === 'Высокий' ? 'Высокая' : result.rows[0].priority === 'Низкий' ? 'Низкая' : 'Средняя',
        repairId: result.rows[0].id,
        targetExecutorName: result.rows[0].executorName,
        title: 'Статус ремонта изменен',
        type: 'repair_status_changed',
      })
    }
    broadcastRealtime({ type: 'repairs:changed' })
    broadcastLogsChanged('audit')
    res.json(mapRepair(result.rows[0]))
  } catch (error) {
    next(error)
  }
})

apiRouter.delete('/repairs/:id', async (req, res, next) => {
  try {
    const result = await db.query<{ equipment: string; id: string; substation: string }>(
      'delete from repairs where id = $1 returning id, equipment, substation',
      [req.params.id],
    )

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Ремонт не найден' })
      return
    }

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'repair', $3::uuid, 'Удаление ремонта', 'Ремонт удален', $4, $5, 'success', 'warning', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, result.rows[0].id, `${result.rows[0].equipment} (${result.rows[0].substation})`, getClientIp(req)],
    )
    broadcastRealtime({ type: 'repairs:changed' })
    broadcastLogsChanged('audit')
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/repairs/:id/comments', async (req, res, next) => {
  try {
    const repair = await db.query<{ id: string }>('select id from repairs where id = $1 limit 1', [req.params.id])

    if (!repair.rows[0]) {
      res.status(404).json({ message: 'Ремонт не найден' })
      return
    }

    const result = await db.query(
      `
        select
          id,
          author_name as "authorName",
          message,
          created_at as "createdAt"
        from repair_comments
        where repair_id = $1
        order by created_at, id
      `,
      [req.params.id],
    )

    res.json(result.rows.map(mapRepairComment))
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/repairs/:id/comments', async (req, res, next) => {
  try {
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : ''

    if (!message) {
      res.status(400).json({ message: 'Введите комментарий' })
      return
    }

    const repair = await db.query<{ equipment: string; executorName: string | null; id: string; priority: string; substation: string }>(
      'select id, equipment, executor_name as "executorName", priority, substation from repairs where id = $1 limit 1',
      [req.params.id],
    )

    if (!repair.rows[0]) {
      res.status(404).json({ message: 'Ремонт не найден' })
      return
    }

    const result = await db.query(
      `
        insert into repair_comments (repair_id, author_user_id, author_name, message)
        values ($1, $2, $3, $4)
        returning id, author_name as "authorName", message, created_at as "createdAt"
      `,
      [req.params.id, req.authUser!.id, formatShortName(req.authUser!.fullName), message],
    )

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'repair', $3::uuid, 'Комментарий к ремонту', 'Добавлен комментарий к ремонту', $4, $5, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, req.params.id, `${repair.rows[0].equipment} (${repair.rows[0].substation})`, getClientIp(req)],
    )
    await createConfiguredNotifications({
      message: `Добавлен комментарий к ремонту ${repair.rows[0].equipment} (${repair.rows[0].substation}).`,
      priority: repair.rows[0].priority === 'Критический' ? 'Критичная' : repair.rows[0].priority === 'Высокий' ? 'Высокая' : repair.rows[0].priority === 'Низкий' ? 'Низкая' : 'Средняя',
      repairId: req.params.id,
      targetExecutorName: repair.rows[0].executorName,
      title: 'Комментарий к ремонту',
      type: 'repair_comment',
    })
    broadcastRealtime({ type: 'repairs:changed' })
    broadcastLogsChanged('audit')
    res.status(201).json(mapRepairComment(result.rows[0]))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/warnings', async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        id,
        severity,
        title,
        event_time as "eventTime",
        description,
        equipment,
        location,
        actions,
        active,
        resolved_at as "resolvedAt",
        created_at as "createdAt",
        updated_at as "updatedAt"
      from warnings
      order by
        active desc,
        coalesce(resolved_at, updated_at) desc,
        created_at desc
    `)

    res.json(result.rows.map(mapWarning))
  } catch (error) {
    next(error)
  }
})

apiRouter.patch('/warnings/:id', async (req, res, next) => {
  try {
    const { active } = req.body as { active?: boolean }

    if (typeof active !== 'boolean') {
      res.status(400).json({ message: 'Передайте active: true или active: false' })
      return
    }

    const result = await db.query(
      `
        update warnings
        set active = $2,
            resolved_at = case when $2 = false then coalesce(resolved_at, now()) else null end,
            updated_at = now()
        where id = $1
        returning
          id,
          severity,
          title,
          event_time as "eventTime",
          description,
          equipment,
          location,
          actions,
          active,
          resolved_at as "resolvedAt",
          created_at as "createdAt",
          updated_at as "updatedAt"
      `,
      [req.params.id, active],
    )

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Оповещение не найдено' })
      return
    }

    broadcastRealtime({ type: 'warnings:changed' })
    res.json(mapWarning(result.rows[0]))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/roles', requireAdmin, async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        r.id,
        r.name,
        r.description,
        r.permissions,
        count(u.id)::int as "usersCount",
        r.created_at as "createdAt",
        r.updated_at as "updatedAt"
      from roles r
      left join users u on u.role_id = r.id
      group by r.id
      order by
        case r.name
          when 'Администратор' then 1
          when 'Диспетчер' then 2
          when 'Инженер' then 3
          when 'Наблюдатель' then 4
          when 'Не определено' then 5
          else 6
        end,
        r.name
    `)
    res.json(result.rows.map((role) => ({ ...role, color: mapRoleColor(role.name) })))
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/roles', requireAdmin, async (req, res, next) => {
  try {
    const { name, description = '', permissions = {} } = req.body
    const result = await db.query(
      `
        insert into roles (name, description, permissions)
        values ($1, $2, $3)
        returning id, name, description, permissions, created_at as "createdAt", updated_at as "updatedAt"
      `,
      [name, description, permissions],
    )
    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'role', $3::uuid, 'Создание роли', 'Роль создана', $4, $5, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, result.rows[0].id, result.rows[0].name, getClientIp(req)],
    )
    broadcastRealtime({ type: 'auth:changed' })
    broadcastLogsChanged('audit')
    res.status(201).json(result.rows[0])
  } catch (error) {
    next(error)
  }
})

apiRouter.put('/roles/:id', requireAdmin, async (req, res, next) => {
  try {
    const { name, description = '', permissions = {} } = req.body
    const result = await db.query(
      `
        update roles
        set name = $2,
            description = $3,
            permissions = $4,
            updated_at = now()
        where id = $1
        returning id, name, description, permissions, updated_at as "updatedAt"
      `,
      [req.params.id, name, description, permissions],
    )

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Роль не найдена' })
      return
    }

    broadcastRealtime({ type: 'auth:changed' })
    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'role', $3::uuid, 'Изменение роли', 'Роль изменена', $4, $5, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, req.params.id, result.rows[0].name, getClientIp(req)],
    )
    broadcastLogsChanged('audit')
    res.json({ ...result.rows[0], color: mapRoleColor(result.rows[0].name) })
  } catch (error) {
    next(error)
  }
})

apiRouter.delete('/roles/:id', requireAdmin, async (req, res, next) => {
  try {
    await db.query('begin')

    const role = await db.query<{ id: string; name: string }>(
      'select id, name from roles where id = $1 limit 1',
      [req.params.id],
    )

    if (!role.rows[0]) {
      await db.query('rollback')
      res.status(404).json({ message: 'Роль не найдена' })
      return
    }

    if (['Администратор', 'Не определено'].includes(role.rows[0].name)) {
      await db.query('rollback')
      res.status(400).json({ message: 'Нельзя удалить системную роль' })
      return
    }

    const fallbackRole = await db.query<{ id: string }>(
      'select id from roles where name = $1 limit 1',
      ['Не определено'],
    )

    if (!fallbackRole.rows[0]) {
      await db.query('rollback')
      res.status(500).json({ message: 'Роль для безопасного переноса пользователей не найдена' })
      return
    }

    const reassignedUsers = await db.query<{ count: string }>(
      `
        with moved as (
          update users
          set role_id = $2,
              updated_at = now()
          where role_id = $1
          returning id
        )
        select count(*)::text as count from moved
      `,
      [req.params.id, fallbackRole.rows[0].id],
    )

    await db.query('delete from roles where id = $1', [req.params.id])
    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, details, created_at)
        values ($1, $2, 'role', $3::uuid, 'Удаление роли', 'Роль удалена', $4, $5, 'success', 'warning', 'audit', $6::jsonb, now())
      `,
      [
        req.authUser!.id,
        req.authUser!.email,
        req.params.id,
        role.rows[0].name,
        getClientIp(req),
        JSON.stringify({ reassignedUsers: Number(reassignedUsers.rows[0]?.count ?? 0), fallbackRole: 'Не определено' }),
      ],
    )
    await db.query('commit')

    broadcastRealtime({ type: 'auth:changed' })
    broadcastLogsChanged('audit')
    res.status(204).end()
  } catch (error) {
    await db.query('rollback').catch(() => undefined)
    next(error)
  }
})

apiRouter.get('/users', requireAdmin, async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        u.id,
        u.full_name as "fullName",
        u.email,
        u.status,
        u.last_login_at as "lastLoginAt",
        exists (
          select 1
          from user_sessions s
          cross join security_settings ss
          where s.user_id = u.id
            and s.expires_at > now()
            and (
              r.name = 'Администратор'
              or s.last_seen_at > now() - (ss.session_idle_timeout_minutes::text || ' minutes')::interval
            )
        ) as "isOnline",
        block.reason as "temporaryBlockReason",
        block.blocked_until as "temporaryBlockedUntil",
        r.id as "roleId",
        r.name as "roleName"
      from users u
      left join roles r on r.id = u.role_id
      left join lateral (
        select reason, blocked_until
        from auth_ip_blocks
        where (user_id = u.id or lower(email) = lower(u.email))
          and blocked_until > now()
        order by created_at desc
        limit 1
      ) block on true
      order by u.full_name
    `)
    res.json(result.rows)
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/users', requireAdmin, async (req, res, next) => {
  try {
    const { fullName, email, roleId, status = 'active', password = 'Dispatcher1!' } = req.body
    const settings = await getSecuritySettings()
    const emailErrors = validateEmailPolicy(String(email), settings)

    if (emailErrors.length > 0) {
      res.status(400).json({ message: emailErrors.join('. ') })
      return
    }

    const passwordErrors = validatePasswordPolicy(String(password), settings)

    if (passwordErrors.length > 0) {
      res.status(400).json({ message: passwordErrors.join('. ') })
      return
    }

    const result = await db.query(
      `
        insert into users (full_name, email, role_id, status, password_hash, password_changed_at)
        values ($1, lower($2), $3, $4, crypt($5, gen_salt('bf')), now())
        returning id
      `,
      [fullName, email, roleId, status, password],
    )

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'user', $3::uuid, 'Создание пользователя', 'Пользователь создан', $4, $5, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, result.rows[0].id, String(email).toLowerCase(), getClientIp(req)],
    )
    broadcastRealtime({ type: 'auth:changed', userId: result.rows[0].id })
    broadcastLogsChanged('audit')
    res.status(201).json({ id: result.rows[0].id })
  } catch (error) {
    next(error)
  }
})

apiRouter.put('/users/:id', requireAdmin, async (req, res, next) => {
  try {
    const { fullName, email, roleId, status } = req.body
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : ''
    const settings = await getSecuritySettings()
    const normalizedEmail = String(email).trim().toLowerCase()

    if (newPassword.trim()) {
      const passwordErrors = validatePasswordPolicy(newPassword, settings)

      if (passwordErrors.length > 0) {
        res.status(400).json({ message: passwordErrors.join('. ') })
        return
      }
    }

    if (req.params.id === req.authUser?.id && status === 'blocked') {
      res.status(400).json({ message: 'Нельзя заблокировать текущего пользователя' })
      return
    }

    const targetUser = await db.query<{ email: string; roleName: string; status: string }>(
      `
        select
          u.email,
          coalesce(r.name, 'Пользователь') as "roleName",
          u.status
        from users u
        left join roles r on r.id = u.role_id
        where u.id = $1
        limit 1
      `,
      [req.params.id],
    )

    if (!targetUser.rows[0]) {
      res.status(404).json({ message: 'Пользователь не найден' })
      return
    }

    if (targetUser.rows[0].email.toLowerCase() !== normalizedEmail) {
      const emailErrors = validateEmailPolicy(normalizedEmail, settings)

      if (emailErrors.length > 0) {
        res.status(400).json({ message: emailErrors.join('. ') })
        return
      }
    }

    if (targetUser.rows[0].roleName === 'Администратор' && status === 'blocked') {
      res.status(400).json({ message: 'Нельзя заблокировать администратора' })
      return
    }

    const result = await db.query(
      `
        update users
        set full_name = $2,
            email = lower($3),
            role_id = $4,
            status = $5,
            password_hash = case when $6 <> '' then crypt($6, gen_salt('bf')) else password_hash end,
            password_changed_at = case when $6 <> '' then now() else password_changed_at end,
            updated_at = now()
        where id = $1
        returning id, status
      `,
      [req.params.id, fullName, normalizedEmail, roleId, status, newPassword.trim()],
    )

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Пользователь не найден' })
      return
    }

    if (result.rows[0].status === 'blocked') {
      await db.query('delete from user_sessions where user_id = $1', [result.rows[0].id])
    }

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'user', $3::uuid, 'Изменение пользователя', $4, $5, $6, 'success', $7, 'audit', now())
      `,
      [
        req.authUser!.id,
        req.authUser!.email,
        req.params.id,
        result.rows[0].status === 'blocked' ? 'Пользователь заблокирован' : 'Пользователь изменен',
        normalizedEmail,
        getClientIp(req),
        result.rows[0].status === 'blocked' ? 'warning' : 'info',
      ],
    )
    broadcastRealtime({
      type: 'auth:changed',
      reason: result.rows[0].status === 'blocked' ? 'account_blocked' : undefined,
      userId: result.rows[0].id,
    })
    broadcastLogsChanged('audit')
    res.json({ id: result.rows[0].id })
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/users/:id/unblock', requireAdmin, async (req, res, next) => {
  try {
    const targetUser = await db.query<{ email: string; id: string }>(
      `
        update users
        set status = 'active',
            updated_at = now()
        where id = $1
        returning id, email
      `,
      [req.params.id],
    )

    if (!targetUser.rows[0]) {
      res.status(404).json({ message: 'Пользователь не найден' })
      return
    }

    await db.query(
      `
        delete from auth_ip_blocks
        where user_id = $1
          or lower(email) = lower($2)
      `,
      [targetUser.rows[0].id, targetUser.rows[0].email],
    )

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'user', $3::uuid, 'Разблокировка пользователя', 'Пользователь разблокирован', $4, $5, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, targetUser.rows[0].id, targetUser.rows[0].email, getClientIp(req)],
    )
    broadcastRealtime({ type: 'auth:changed', userId: targetUser.rows[0].id })
    broadcastLogsChanged('audit')
    res.json({ id: targetUser.rows[0].id })
  } catch (error) {
    next(error)
  }
})

apiRouter.delete('/users/:id', requireAdmin, async (req, res, next) => {
  try {
    if (req.params.id === req.authUser?.id) {
      res.status(400).json({ message: 'Нельзя удалить текущего пользователя' })
      return
    }

    const result = await db.query('delete from users where id = $1 returning id', [req.params.id])

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Пользователь не найден' })
      return
    }

    broadcastRealtime({ type: 'auth:changed', userId: String(req.params.id) })
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/security/settings', requireAdmin, async (_req, res, next) => {
  try {
    res.json(await getSecuritySettings())
  } catch (error) {
    next(error)
  }
})

apiRouter.put('/security/settings', requireAdmin, async (req, res, next) => {
  try {
    const settings = req.body
    const result = await db.query(
      `
        update security_settings
        set password_min_length = $1,
            password_require_uppercase = $2,
            password_require_digits = $3,
            password_require_special = $4,
            allowed_email_domain = $5,
            password_expires_days = $6,
            password_history_count = $7,
            two_factor_enabled = $8,
            two_factor_method = $9,
            session_idle_timeout_minutes = $10,
            max_parallel_sessions = $11,
            block_on_session_limit = $12,
            failed_attempts_limit = $13,
            lockout_duration_minutes = $14,
            ip_whitelist_enabled = $15,
            updated_at = now()
        where id = true
        returning id
      `,
      [
        settings.passwordMinLength,
        settings.passwordRequireUppercase,
        settings.passwordRequireDigits,
        settings.passwordRequireSpecial,
        settings.allowedEmailDomain,
        settings.passwordExpiresDays,
        settings.passwordHistoryCount,
        settings.twoFactorEnabled,
        settings.twoFactorMethod,
        settings.sessionIdleTimeoutMinutes,
        settings.maxParallelSessions,
        settings.blockOnSessionLimit,
        settings.failedAttemptsLimit,
        settings.lockoutDurationMinutes,
        settings.ipWhitelistEnabled,
      ],
    )

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Настройки не найдены' })
      return
    }

    const savedSettings = await getSecuritySettings()
    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, action, message, object_name, ip_address, status, severity, scope, details, created_at)
        values ($1, $2, 'security', 'Изменение настроек безопасности', 'Настройки безопасности изменены', 'Безопасность', $3, 'success', 'warning', 'audit', $4::jsonb, now())
      `,
      [req.authUser!.id, req.authUser!.email, getClientIp(req), JSON.stringify(savedSettings)],
    )
    broadcastRealtime({ type: 'security:changed' })
    broadcastLogsChanged('audit')
    res.json(savedSettings)
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/security/sessions', requireAdmin, async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        s.id,
        u.full_name as "user",
        coalesce(s.ip_address, 'unknown') as "ip",
        s.created_at as "createdAt",
        s.last_seen_at as "lastSeenAt",
        coalesce(s.user_agent, 'unknown') as "client"
      from user_sessions s
      join users u on u.id = s.user_id
      where s.expires_at > now()
      order by s.last_seen_at desc
    `)
    res.json(result.rows)
  } catch (error) {
    next(error)
  }
})

apiRouter.delete('/security/sessions', requireAdmin, async (req, res, next) => {
  try {
    const result = await db.query<{ count: string }>(
      `
        with deleted as (
          delete from user_sessions
          returning id
        )
        select count(*)::text as count from deleted
      `,
    )
    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, action, message, object_name, ip_address, status, severity, scope, details, created_at)
        values ($1, $2, 'security', 'Завершение всех сессий', 'Администратор завершил все активные сессии', 'Безопасность', $3, 'success', 'warning', 'audit', $4::jsonb, now())
      `,
      [req.authUser!.id, req.authUser!.email, getClientIp(req), JSON.stringify({ terminatedSessions: Number(result.rows[0]?.count ?? 0) })],
    )
    broadcastRealtime({ type: 'auth:changed', reason: 'session_terminated_by_admin' })
    broadcastLogsChanged('audit')
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.delete('/security/sessions/:id', requireAdmin, async (req, res, next) => {
  try {
    const result = await db.query<{ userEmail: string; userId: string }>(
      `
        delete from user_sessions s
        using users u
        where s.id = $1
          and u.id = s.user_id
        returning s.user_id as "userId", u.email as "userEmail"
      `,
      [req.params.id],
    )
    if (result.rows[0]) {
      await db.query(
        `
          insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
          values ($1, $2, 'security', $3::uuid, 'Завершение сессии', 'Администратор завершил пользовательскую сессию', $4, $5, 'success', 'warning', 'audit', now())
        `,
        [req.authUser!.id, req.authUser!.email, result.rows[0].userId, result.rows[0].userEmail, getClientIp(req)],
      )
    }
    broadcastRealtime({
      type: 'auth:changed',
      reason: 'session_terminated_by_admin',
      userId: result.rows[0]?.userId,
    })
    if (result.rows[0]) {
      broadcastLogsChanged('audit')
    }
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/weather/brest', async (_req, res, next) => {
  try {
    const params = new URLSearchParams({
      latitude: '52.0976',
      longitude: '23.7341',
      current:
        'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,pressure_msl,precipitation,weather_code',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max',
      forecast_days: '7',
      hourly: 'temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code',
      timezone: 'Europe/Minsk',
      wind_speed_unit: 'ms',
    })

    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
      signal: AbortSignal.timeout(8000),
    })

    if (!response.ok) {
      res.status(502).json({ message: 'Не удалось получить погоду Open-Meteo' })
      return
    }

    const data = (await response.json()) as {
      current?: {
        apparent_temperature?: number
        precipitation?: number
        pressure_msl?: number
        relative_humidity_2m?: number
        temperature_2m?: number
        time?: string
        weather_code?: number
        wind_speed_10m?: number
      }
      daily?: {
        precipitation_sum?: number[]
        temperature_2m_max?: number[]
        temperature_2m_min?: number[]
        time?: string[]
        weather_code?: number[]
        wind_speed_10m_max?: number[]
      }
      hourly?: {
        precipitation?: number[]
        relative_humidity_2m?: number[]
        temperature_2m?: number[]
        time?: string[]
        weather_code?: number[]
        wind_speed_10m?: number[]
      }
    }
    const current = data.current
    const currentTime = current?.time ? new Date(current.time).getTime() : Date.now()
    const hourlyTimes = data.hourly?.time ?? []
    const startIndex = hourlyTimes.findIndex((time) => new Date(time).getTime() >= currentTime)
    const forecastStartIndex = startIndex >= 0 ? startIndex : 0
    const hourlyForecast = hourlyTimes.slice(forecastStartIndex, forecastStartIndex + 8).map((time, index) => {
      const dataIndex = forecastStartIndex + index
      const temperature = Math.round(data.hourly?.temperature_2m?.[dataIndex] ?? current?.temperature_2m ?? 0)
      const humidity = Math.round(data.hourly?.relative_humidity_2m?.[dataIndex] ?? current?.relative_humidity_2m ?? 0)
      const windSpeed = Number((data.hourly?.wind_speed_10m?.[dataIndex] ?? current?.wind_speed_10m ?? 0).toFixed(1))
      const precipitation = Number((data.hourly?.precipitation?.[dataIndex] ?? current?.precipitation ?? 0).toFixed(1))
      const weatherCode = data.hourly?.weather_code?.[dataIndex] ?? current?.weather_code

      return {
        description: mapWeatherDescription(weatherCode),
        humidity,
        label: formatWeatherHourLabel(time),
        load: Math.round(3600 + Math.max(0, temperature - 18) * 82 + humidity * 3),
        precipitation,
        temperature,
        windSpeed,
      }
    })
    const week = (data.daily?.time ?? []).slice(0, 7).map((time, index) => {
      const weatherCode = data.daily?.weather_code?.[index]
      const precipitation = Number((data.daily?.precipitation_sum?.[index] ?? 0).toFixed(1))

      return {
        description: mapWeatherDescription(weatherCode),
        humidity: Math.round(current?.relative_humidity_2m ?? 0),
        label: formatWeatherDayLabel(time),
        precipitation,
        temperature: Math.round(data.daily?.temperature_2m_max?.[index] ?? current?.temperature_2m ?? 0),
        temperatureMin: Math.round(data.daily?.temperature_2m_min?.[index] ?? current?.temperature_2m ?? 0),
        thunderstorm: (weatherCode ?? 0) >= 95,
        windSpeed: Number((data.daily?.wind_speed_10m_max?.[index] ?? current?.wind_speed_10m ?? 0).toFixed(1)),
      }
    })

    res.json({
      apparentTemperature: Math.round(current?.apparent_temperature ?? current?.temperature_2m ?? 0),
      description: mapWeatherDescription(current?.weather_code),
      humidity: Math.round(current?.relative_humidity_2m ?? 0),
      hourlyForecast,
      location: 'Брест',
      precipitation: Number((current?.precipitation ?? 0).toFixed(1)),
      pressure: Math.round((current?.pressure_msl ?? 1013) * 0.750062),
      temperature: Math.round(current?.temperature_2m ?? 0),
      time: current?.time ?? new Date().toISOString(),
      thunderstorm: (current?.weather_code ?? 0) >= 95,
      week,
      windSpeed: Number((current?.wind_speed_10m ?? 0).toFixed(1)),
    })
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/substations', async (_req, res, next) => {
  try {
    const result = await db.query(`
      select id, code, name, voltage_kv as "voltageKv", status
      from substations
      order by code
    `)
    res.json(result.rows)
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/devices', async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        d.id,
        d.inventory_number as "inventoryNumber",
        d.name,
        d.type,
        d.status,
        s.code as "substationCode",
        s.name as "substationName"
      from devices d
      left join substations s on s.id = d.substation_id
      order by d.inventory_number
    `)
    res.json(result.rows)
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/geo-data', async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        g.id,
        g.latitude,
        g.longitude,
        g.marker_color as "markerColor",
        s.code as "substationCode",
        s.name as "substationName",
        d.inventory_number as "deviceInventoryNumber",
        d.name as "deviceName"
      from geo_data g
      left join substations s on s.id = g.substation_id
      left join devices d on d.id = g.device_id
      order by s.code nulls last
    `)
    res.json(result.rows)
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/system-events', requireAuth, async (req, res, next) => {
  try {
    const rawPage = Number.parseInt(typeof req.query.page === 'string' ? req.query.page : '1', 10)
    const rawLimit = Number.parseInt(typeof req.query.limit === 'string' ? req.query.limit : '10', 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 10
    const offset = (page - 1) * limit
    const type = typeof req.query.type === 'string' ? req.query.type : 'Все'
    const query = typeof req.query.query === 'string' ? req.query.query.trim().toLowerCase() : ''
    const period = typeof req.query.period === 'string' ? req.query.period : 'all'
    const device = typeof req.query.device === 'string' ? req.query.device : 'all'
    const user = typeof req.query.user === 'string' ? req.query.user : 'all'
    const filterParams: Array<number | string> = []
    const filters = ['true']

    if (type !== 'Все') {
      filterParams.push(type)
      filters.push(`a.severity = $${filterParams.length}`)
    }

    if (query) {
      filterParams.push(`%${query}%`)
      filters.push(`lower(concat_ws(' ', a.title, a.description, a.device_value, events.title, events.description, events.actor_name)) like $${filterParams.length}`)
    }

    if (period === 'today') {
      filters.push(`events.occurred_at >= date_trunc('day', now())`)
    } else if (period === '7d') {
      filters.push(`events.occurred_at >= now() - interval '7 days'`)
    } else if (period === '30d') {
      filters.push(`events.occurred_at >= now() - interval '30 days'`)
    }

    if (device !== 'all') {
      filterParams.push(device)
      filters.push(`a.device_value = $${filterParams.length}`)
    }

    if (user !== 'all') {
      filterParams.push(`%${user}%`)
      filters.push(`concat_ws(' ', events.actor_role, events.actor_name) ilike $${filterParams.length}`)
    }

    const whereSql = filters.join(' and ')
    const baseEventsSql = `
      from (
        select distinct on (alarm_id, action, date_trunc('second', occurred_at))
          *
        from alarm_timeline
        where action <> 'assigned'
        order by alarm_id, action, date_trunc('second', occurred_at), occurred_at desc, created_at desc
      ) events
      join alarms a on a.id = events.alarm_id
      where ${whereSql}
    `
    const countResult = await db.query<{ count: string }>(
      `select count(*)::text as count ${baseEventsSql}`,
      filterParams,
    )
    const count = Number(countResult.rows[0]?.count ?? 0)
    const pages = Math.max(1, Math.ceil(count / limit))
    const result = await db.query(
      `
        select
          events.id,
          to_char(events.occurred_at at time zone 'Europe/Minsk', 'HH24:MI:SS') as time,
          to_char(events.occurred_at at time zone 'Europe/Minsk', 'DD.MM.YYYY') as date,
          events.occurred_at as "occurredAt",
          a.severity,
          case
            when events.action = 'created' then 'Новая авария'
            when events.action = 'confirmed' then 'Авария принята'
            when events.action = 'closed' then 'Авария закрыта'
            when events.action = 'priority_changed' then 'Изменен приоритет аварии'
            else events.title
          end as title,
          case
            when a.priority = 'Критичная' then 'red'
            when a.priority = 'Высокая' then 'yellow'
            when a.priority in ('Средняя', 'Низкая') then 'blue'
            else a.accent
          end as accent,
          a.priority,
          a.device_label as "deviceLabel",
          a.device_value as "deviceValue",
          a.parameter_line as "parameterLine",
          concat_ws(' ', events.description, nullif(a.description, '')) as description,
          a.status,
          a.acknowledgement,
          case
            when events.actor_name <> 'АСЦМ' then events.actor_role || ': ' || events.actor_name
            else null
          end as "userLine",
          (
            select coalesce(
              jsonb_agg(
                jsonb_build_object(
                  'id', timeline.id,
                  'title', timeline.title,
                  'description', timeline.description,
                  'time', to_char(timeline.occurred_at at time zone 'Europe/Minsk', 'HH24:MI:SS'),
                  'date', to_char(timeline.occurred_at at time zone 'Europe/Minsk', 'DD.MM.YYYY'),
                  'actor', timeline.actor_name,
                  'role', timeline.actor_role,
                  'status', timeline.action
                )
                order by timeline.occurred_at, timeline.created_at
              ),
              '[]'::jsonb
            )
            from alarm_timeline timeline
            where timeline.alarm_id = a.id
          ) as timeline
        ${baseEventsSql}
        order by events.occurred_at desc, events.created_at desc
        limit $${filterParams.length + 1}
        offset $${filterParams.length + 2}
      `,
      [...filterParams, limit, offset],
    )

    const summaryResult = await db.query<{
      alarms: string
      critical: string
      high: string
      total: string
      warnings: string
    }>(`
      select
        count(*)::text as total,
        count(*) filter (where a.severity = 'Авария')::text as alarms,
        count(*) filter (where a.priority = 'Критичная')::text as critical,
        count(*) filter (where a.priority = 'Высокая')::text as high,
        count(*) filter (where a.priority in ('Высокая', 'Средняя'))::text as warnings
      from alarm_timeline t
      join alarms a on a.id = t.alarm_id
      where t.occurred_at >= now() - interval '24 hours'
        and t.action <> 'assigned'
    `)
    const summaryRow = summaryResult.rows[0]

    res.json({
      count,
      items: result.rows,
      pages,
      summary: {
        alarms: Number(summaryRow?.alarms ?? 0),
        critical: Number(summaryRow?.critical ?? 0),
        high: Number(summaryRow?.high ?? 0),
        total: Number(summaryRow?.total ?? 0),
        warnings: Number(summaryRow?.warnings ?? 0),
      },
    })
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/alarms', requirePermission('Аварии', 'view'), async (req, res, next) => {
  try {
    const rawPage = Number.parseInt(typeof req.query.page === 'string' ? req.query.page : '1', 10)
    const rawLimit = Number.parseInt(typeof req.query.limit === 'string' ? req.query.limit : '5', 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 5
    const offset = (page - 1) * limit
    const status = typeof req.query.status === 'string' ? req.query.status : 'all'
    const priority = typeof req.query.priority === 'string' ? req.query.priority : 'all'
    const params: Array<number | string> = []
    const filters = ['true']

    if (status === 'active') {
      filters.push(`a.status = 'Активна'`)
    } else if (status === 'accepted') {
      filters.push(`a.status = 'Принята'`)
    } else if (status === 'closed') {
      filters.push(`a.status = 'Закрыта'`)
    }

    if (['Критичная', 'Высокая', 'Средняя', 'Низкая'].includes(priority)) {
      params.push(priority)
      filters.push(`a.priority = $${params.length}`)
    }

    const whereSql = filters.join(' and ')
    const countResult = await db.query<{ count: string }>(
      `
        select count(*)::text as count
        from alarms a
        where ${whereSql}
      `,
      params,
    )
    const count = Number(countResult.rows[0]?.count ?? 0)
    const pages = Math.max(1, Math.ceil(count / limit))
    const result = await db.query(`
      select
        page_alarms.id,
        page_alarms.external_key as "externalKey",
        to_char(page_alarms.occurred_at at time zone 'Europe/Minsk', 'HH24:MI:SS') as time,
        to_char(page_alarms.occurred_at at time zone 'Europe/Minsk', 'DD.MM.YYYY') as date,
        page_alarms.occurred_at as "occurredAt",
        to_char(page_alarms.last_action_at at time zone 'Europe/Minsk', 'HH24:MI:SS') as "lastActionTime",
        to_char(page_alarms.last_action_at at time zone 'Europe/Minsk', 'DD.MM.YYYY') as "lastActionDate",
        page_alarms.last_action_at as "lastActionAt",
        page_alarms.severity,
        page_alarms.title,
        page_alarms.accent,
        page_alarms.priority,
        page_alarms.device_label as "deviceLabel",
        page_alarms.device_value as "deviceValue",
        page_alarms.parameter_line as "parameterLine",
        page_alarms.description,
        page_alarms.status,
        page_alarms.acknowledgement,
        case
          when page_alarms.assigned_actor_name is not null then 'Принял: ' || page_alarms.assigned_actor_name
          else null
        end as "userLine",
        coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', t.id,
              'title', t.title,
              'description', t.description,
              'time', to_char(t.occurred_at at time zone 'Europe/Minsk', 'HH24:MI:SS'),
              'date', to_char(t.occurred_at at time zone 'Europe/Minsk', 'DD.MM.YYYY'),
              'actor', t.actor_name,
              'role', t.actor_role,
              'status', t.action
            )
            order by t.occurred_at, t.created_at
          ) filter (where t.id is not null),
          '[]'::jsonb
        ) as timeline
      from (
        select
          a.*,
          coalesce(latest.occurred_at, a.occurred_at) as last_action_at,
          assigned.actor_name as assigned_actor_name
        from alarms a
        left join lateral (
          select occurred_at
          from alarm_timeline
          where alarm_id = a.id
          order by occurred_at desc, created_at desc
          limit 1
        ) latest on true
        left join lateral (
          select actor_name
          from alarm_timeline
          where alarm_id = a.id
            and action in ('assigned', 'confirmed')
            and actor_name <> 'АСЦМ'
          order by occurred_at desc, created_at desc
          limit 1
        ) assigned on true
        where ${whereSql}
        order by coalesce(latest.occurred_at, a.occurred_at) desc
        limit $${params.length + 1}
        offset $${params.length + 2}
      ) page_alarms
      left join alarm_timeline t on t.alarm_id = page_alarms.id
      group by page_alarms.id,
        page_alarms.external_key,
        page_alarms.occurred_at,
        page_alarms.last_action_at,
        page_alarms.severity,
        page_alarms.title,
        page_alarms.accent,
        page_alarms.priority,
        page_alarms.device_label,
        page_alarms.device_value,
        page_alarms.parameter_line,
        page_alarms.description,
        page_alarms.status,
        page_alarms.acknowledgement,
        page_alarms.assigned_actor_name
      order by page_alarms.last_action_at desc
    `, [...params, limit, offset])

    const summaryResult = await db.query<{
      active: string
      closedToday: string
      critical: string
      high: string
      medium: string
    }>(`
      select
        count(*) filter (where status = 'Активна')::text as active,
        count(*) filter (where status = 'Закрыта' and closed_at >= date_trunc('day', now() at time zone 'Europe/Minsk') at time zone 'Europe/Minsk')::text as "closedToday",
        count(*) filter (where priority = 'Критичная')::text as critical,
        count(*) filter (where priority = 'Высокая')::text as high,
        count(*) filter (where priority = 'Средняя')::text as medium
      from alarms
    `)
    const summaryRow = summaryResult.rows[0]

    res.json({
      count,
      items: result.rows,
      pages,
      summary: {
        active: Number(summaryRow?.active ?? 0),
        closedToday: Number(summaryRow?.closedToday ?? 0),
        critical: Number(summaryRow?.critical ?? 0),
        high: Number(summaryRow?.high ?? 0),
        medium: Number(summaryRow?.medium ?? 0),
      },
    })
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/alarms', requirePermission('Аварии', 'approve'), async (req, res, next) => {
  try {
    const deviceValue = typeof req.body.deviceValue === 'string' ? req.body.deviceValue.trim() : ''
    const parameterLine = typeof req.body.parameterLine === 'string' ? req.body.parameterLine.trim() : ''
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : ''
    const title = typeof req.body.title === 'string' && req.body.title.trim()
      ? req.body.title.trim()
      : 'АВАРИЯ ПОДТВЕРЖДЕНА ДИСПЕТЧЕРОМ'

    if (!deviceValue || !parameterLine || !description) {
      res.status(400).json({ message: 'Укажите устройство, параметр и описание аварии' })
      return
    }

    const alarm = await db.query<{ id: string; priority: 'Критичная' | 'Высокая' | 'Средняя' | 'Низкая' }>(
      `
        insert into alarms (
          external_key,
          title,
          severity,
          accent,
          priority,
          device_label,
          device_value,
          parameter_line,
          description,
          status,
          acknowledgement,
          occurred_at,
          confirmed_at
        )
        values (
          'manual-' || gen_random_uuid()::text,
          $1,
          'Авария',
          'blue',
          'Средняя',
          'Устройство:',
          $2,
          $3,
          $4,
          'Принята',
          null,
          now(),
          now()
        )
        returning id, priority
      `,
      [title, deviceValue, parameterLine, description],
    )

    const actorName = formatShortName(req.authUser!.fullName)
    const actorRole = req.authUser!.position

    await db.query(
      `
        insert into alarm_timeline (
          alarm_id,
          external_key,
          action,
          title,
          description,
          actor_user_id,
          actor_name,
          actor_role,
          occurred_at
        )
        values (
          $1::uuid,
          ($1::uuid)::text || '-manual-created',
          'created',
          'Авария создана вручную',
          'Пользователь добавил аварию вручную и взял ее в работу.',
          $2,
          $3,
          $4,
          now()
        )
      `,
      [alarm.rows[0].id, req.authUser!.id, actorName, actorRole],
    )

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'alarm', $3::uuid, 'Создание аварии', 'Авария добавлена вручную', $4, $5, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, alarm.rows[0].id, deviceValue, getClientIp(req)],
    )
    await createConfiguredNotifications({
      alarmId: alarm.rows[0].id,
      message: `Создана авария по устройству ${deviceValue}: ${description}`,
      priority: 'Средняя',
      title,
      type: 'alarm_created',
    })

    broadcastAlarmDataChanged()
    res.status(201).json({ id: alarm.rows[0].id })
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/alarms/:id/confirm', requirePermission('Аварии', 'approve'), async (req, res, next) => {
  try {
    const alarm = await db.query<{ id: string; priority: 'Критичная' | 'Высокая' | 'Средняя' | 'Низкая'; status: string }>(
      `
        update alarms
        set status = 'Принята',
            acknowledgement = null,
            confirmed_at = coalesce(confirmed_at, now()),
            updated_at = now()
        where id = $1
          and status <> 'Закрыта'
        returning id, priority, status
      `,
      [req.params.id],
    )

    if (!alarm.rows[0]) {
      res.status(404).json({ message: 'Активная авария не найдена' })
      return
    }

    const actorName = formatShortName(req.authUser!.fullName)
    const actorRole = req.authUser!.position

    await db.query(
      `
        insert into alarm_timeline (
          alarm_id,
          external_key,
          action,
          title,
          description,
          actor_user_id,
          actor_name,
          actor_role,
          occurred_at
        )
        values (
          $1::uuid,
          ($1::uuid)::text || '-confirmed-' || gen_random_uuid()::text,
          'confirmed',
          'Авария принята',
          'Пользователь принял аварию в работу.',
          $2,
          $3,
          $4,
          now()
        )
        on conflict (external_key) do nothing
      `,
      [req.params.id, req.authUser!.id, actorName, actorRole],
    )

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'alarm', $3::uuid, 'Принятие аварии', 'Авария принята в работу', 'Авария', $4, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, req.params.id, getClientIp(req)],
    )
    await createConfiguredNotifications({
      alarmId: String(req.params.id),
      message: 'Авария принята в работу.',
      priority: alarm.rows[0].priority,
      title: 'Авария принята',
      type: 'alarm_updated',
    })

    broadcastAlarmDataChanged()
    res.json({ id: alarm.rows[0].id })
  } catch (error) {
    next(error)
  }
})

apiRouter.patch('/alarms/:id/priority', requirePermission('Аварии', 'approve'), async (req, res, next) => {
  try {
    const priority = typeof req.body.priority === 'string' ? req.body.priority.trim() : ''

    if (!['Критичная', 'Высокая', 'Средняя', 'Низкая'].includes(priority)) {
      res.status(400).json({ message: 'Укажите корректный приоритет аварии' })
      return
    }

    const alarm = await db.query<{ id: string; previousPriority: string; priority: string }>(
      `
        with current_alarm as (
          select id, priority from alarms where id = $1
        )
        update alarms
        set priority = $2,
            accent = case
              when $2 = 'Критичная' then 'red'
              when $2 = 'Высокая' then 'yellow'
              else 'blue'
            end,
            updated_at = now()
        from current_alarm
        where alarms.id = current_alarm.id
        returning alarms.id, current_alarm.priority as "previousPriority", alarms.priority
      `,
      [req.params.id, priority],
    )

    if (!alarm.rows[0]) {
      res.status(404).json({ message: 'Авария не найдена' })
      return
    }

    await db.query(
      `
        insert into alarm_timeline (
          alarm_id,
          external_key,
          action,
          title,
          description,
          actor_user_id,
          actor_name,
          actor_role,
          occurred_at
        )
        values (
          $1::uuid,
          ($1::uuid)::text || '-priority-' || gen_random_uuid()::text,
          'priority_changed',
          'Изменен приоритет',
          'Приоритет изменен: ' || $2 || ' → ' || $3,
          $4,
          $5,
          $6,
          now()
        )
      `,
      [
        req.params.id,
        alarm.rows[0].previousPriority,
        alarm.rows[0].priority,
        req.authUser!.id,
        formatShortName(req.authUser!.fullName),
        req.authUser!.position,
      ],
    )

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'alarm', $3::uuid, 'Изменение приоритета аварии', 'Приоритет аварии изменен', 'Авария', $4, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, req.params.id, getClientIp(req)],
    )
    await createConfiguredNotifications({
      alarmId: String(req.params.id),
      message: `Приоритет аварии изменен: ${alarm.rows[0].previousPriority} → ${alarm.rows[0].priority}.`,
      priority: alarm.rows[0].priority as 'Критичная' | 'Высокая' | 'Средняя' | 'Низкая',
      title: 'Приоритет аварии изменен',
      type: 'alarm_priority_changed',
    })

    broadcastAlarmDataChanged()
    res.json({ id: alarm.rows[0].id, priority: alarm.rows[0].priority })
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/alarms/:id/close', requirePermission('Аварии', 'close'), async (req, res, next) => {
  try {
    const alarm = await db.query<{ id: string; priority: 'Критичная' | 'Высокая' | 'Средняя' | 'Низкая' }>(
      `
        update alarms
        set title = 'АВАРИЯ ЗАКРЫТА',
            accent = 'green',
            status = 'Закрыта',
            acknowledgement = null,
            closed_at = coalesce(closed_at, now()),
            updated_at = now()
        where id = $1
        returning id, priority
      `,
      [req.params.id],
    )

    if (!alarm.rows[0]) {
      res.status(404).json({ message: 'Авария не найдена' })
      return
    }

    await db.query(
      `
        insert into alarm_timeline (
          alarm_id,
          external_key,
          action,
          title,
          description,
          actor_user_id,
          actor_name,
          actor_role,
          occurred_at
        )
        values (
          $1::uuid,
          ($1::uuid)::text || '-closed',
          'closed',
          'Закрыта пользователем',
          'Пользователь закрыл аварию после обработки.',
          $2,
          $3,
          $4,
          now()
        )
        on conflict (external_key) do nothing
      `,
      [req.params.id, req.authUser!.id, formatShortName(req.authUser!.fullName), req.authUser!.position],
    )

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, entity_id, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'alarm', $3::uuid, 'Закрытие аварии', 'Авария закрыта', 'Авария', $4, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, req.params.id, getClientIp(req)],
    )
    await createConfiguredNotifications({
      alarmId: String(req.params.id),
      message: 'Авария закрыта после обработки.',
      priority: alarm.rows[0].priority,
      title: 'Авария закрыта',
      type: 'alarm_updated',
    })

    broadcastAlarmDataChanged()
    res.json({ id: alarm.rows[0].id })
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/configuration-data', requirePermission('Конфигурации', 'view'), async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        c.id,
        c.title,
        c.description,
        c.payload,
        c.completion_status as "completionStatus",
        c.sort_order as "sortOrder",
        c.updated_at as "updatedAt",
        u.full_name as "updatedBy"
      from configuration_data_sections c
      left join users u on u.id = c.updated_by
      order by c.sort_order, c.id
    `)

    res.json(result.rows)
  } catch (error) {
    next(error)
  }
})

apiRouter.put('/configuration-data', requirePermission('Конфигурации', 'edit'), async (req, res, next) => {
  try {
    const sections = Array.isArray(req.body.sections) ? req.body.sections : []

    if (sections.length === 0) {
      res.status(400).json({ message: 'Нет секций для сохранения' })
      return
    }

    await db.query('begin')

    for (const section of sections) {
      if (
        typeof section?.id !== 'string'
        || typeof section?.title !== 'string'
        || typeof section?.description !== 'string'
      ) {
        throw new Error('Некорректная структура секции конфигурации')
      }

      const status = ['draft', 'in-progress', 'ready'].includes(section.completionStatus)
        ? section.completionStatus
        : 'draft'
      const sortOrder = Number.isFinite(Number(section.sortOrder)) ? Number(section.sortOrder) : 0

      await db.query(
        `
          insert into configuration_data_sections (
            id,
            title,
            description,
            payload,
            completion_status,
            sort_order,
            updated_by,
            updated_at
          )
          values ($1, $2, $3, $4::jsonb, $5, $6, $7, now())
          on conflict (id) do update
          set title = excluded.title,
              description = excluded.description,
              payload = excluded.payload,
              completion_status = excluded.completion_status,
              sort_order = excluded.sort_order,
              updated_by = excluded.updated_by,
              updated_at = now()
        `,
        [
          section.id,
          section.title,
          section.description,
          JSON.stringify(section.payload ?? {}),
          status,
          sortOrder,
          req.authUser!.id,
        ],
      )
    }

    await db.query(
      `
        insert into logs (user_id, actor_login, entity_type, action, message, object_name, ip_address, status, severity, scope, created_at)
        values ($1, $2, 'configuration', 'Обновление данных интеграции', 'Обновлены необходимые данные для интеграции', 'Конфигурации', $3, 'success', 'info', 'audit', now())
      `,
      [req.authUser!.id, req.authUser!.email, getClientIp(req)],
    )

    await db.query('commit')
    broadcastLogsChanged('audit')
    res.json({ ok: true })
  } catch (error) {
    await db.query('rollback').catch(() => undefined)
    next(error)
  }
})

apiRouter.get('/logs', requireAdmin, async (req, res, next) => {
  try {
    const rawPage = Number.parseInt(typeof req.query.page === 'string' ? req.query.page : '1', 10)
    const rawLimit = Number.parseInt(typeof req.query.limit === 'string' ? req.query.limit : '10', 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 10
    const offset = (page - 1) * limit
    const period = typeof req.query.period === 'string' ? req.query.period : ''
    const user = typeof req.query.user === 'string' ? req.query.user : ''
    const eventType = typeof req.query.eventType === 'string' ? req.query.eventType : ''
    const object = typeof req.query.object === 'string' ? req.query.object : ''
    const scope = typeof req.query.scope === 'string' ? req.query.scope : 'auth'
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : ''
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : ''
    const params: string[] = []
    const filters: string[] = ['true']

    if (scope === 'audit') {
      filters.push(`l.scope = 'audit'`)
    } else {
      filters.push(`l.scope = 'auth'`)
    }

    if (period === 'today') {
      filters.push(`l.created_at >= date_trunc('day', now())`)
    }

    if (period === '7d') {
      filters.push(`l.created_at >= now() - interval '7 days'`)
    }

    if (period === '30d') {
      filters.push(`l.created_at >= now() - interval '30 days'`)
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      params.push(dateFrom)
      filters.push(`l.created_at >= $${params.length}::date`)
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      params.push(dateTo)
      filters.push(`l.created_at < ($${params.length}::date + interval '1 day')`)
    }

    if (user && user !== 'all') {
      params.push(user)
      filters.push(`l.actor_login = $${params.length}`)
    }

    if (eventType === 'auth') {
      filters.push(`l.entity_type = 'auth'`)
    } else if (['alarm', 'configuration', 'repair', 'role', 'security', 'user'].includes(eventType)) {
      params.push(eventType)
      filters.push(`l.entity_type = $${params.length}`)
    } else if (eventType && eventType !== 'all') {
      params.push(eventType)
      filters.push(`l.action = $${params.length}`)
    }

    if (object && object !== 'all') {
      params.push(object)
      filters.push(`l.object_name = $${params.length}`)
    }

    const whereSql = filters.length ? `where ${filters.join(' and ')}` : ''
    const countResult = await db.query<{ count: string }>(
      `
        select count(*)::text as count
        from logs l
        left join users u on u.id = l.user_id
        ${whereSql}
      `,
      params,
    )
    const count = Number(countResult.rows[0]?.count ?? 0)
    const pages = Math.max(1, Math.ceil(count / limit))
    const result = await db.query(
      `
        select
          l.id,
          l.audit_number as "auditId",
          l.entity_type as "entityType",
          l.entity_id as "entityId",
          case when l.entity_type = 'auth' then l.message else l.action end as "event",
          l.message,
          l.object_name as "object",
          l.ip_address as "ipAddress",
          l.status,
          l.denial_reason as "denialReason",
          l.denial_reason_code as "denialReasonCode",
          l.severity,
          l.scope,
          l.created_at as "createdAt",
          l.actor_login as "user",
          u.full_name as "userName",
          u.email as "userEmail"
        from logs l
        left join users u on u.id = l.user_id
        ${whereSql}
        order by l.created_at desc, l.audit_number desc nulls last
        limit $${params.length + 1}
        offset $${params.length + 2}
      `,
      [...params, limit, offset],
    )
    res.json({ count, items: result.rows, pages })
  } catch (error) {
    next(error)
  }
})
