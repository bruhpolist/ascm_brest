import crypto from 'node:crypto'
import net from 'node:net'
import type { NextFunction, Request, Response } from 'express'
import { config } from './config.js'
import { db } from './db.js'

export type AuthenticatedUser = {
  id: string
  avatarUrl: string | null
  fullName: string
  email: string
  position: string
  permissions: Record<string, unknown>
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

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser
    }
  }
}

const sessionTtlMs = config.authSessionTtlDays * 24 * 60 * 60 * 1000

function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function parseCookies(cookieHeader: string | undefined) {
  return Object.fromEntries(
    (cookieHeader ?? '')
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const separatorIndex = part.indexOf('=')
        if (separatorIndex === -1) return [part, '']
        return [part.slice(0, separatorIndex), decodeURIComponent(part.slice(separatorIndex + 1))]
      }),
  )
}

function getSessionToken(req: Request) {
  return parseCookies(req.headers.cookie)[config.authCookieName]
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie(config.authCookieName, token, {
    httpOnly: true,
    secure: config.authCookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: sessionTtlMs,
  })
  if (res.locals.browserId) res.cookie(`${config.authCookieName}_browser`, res.locals.browserId, {
    httpOnly: true, secure: config.authCookieSecure, sameSite: 'lax', path: '/', maxAge: 365 * 86400000,
  })
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(config.authCookieName, {
    httpOnly: true,
    secure: config.authCookieSecure,
    sameSite: 'lax',
    path: '/',
  })
}

export function getClientIp(req: Request) {
  const forwardedFor = req.headers['x-forwarded-for']
  const rawIp = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor?.split(',')[0]
  return (rawIp || req.socket.remoteAddress || 'unknown').trim()
}

export async function getSecuritySettings(): Promise<SecuritySettings> {
  const result = await db.query<SecuritySettings>(`
    select
      password_min_length as "passwordMinLength",
      password_require_uppercase as "passwordRequireUppercase",
      password_require_digits as "passwordRequireDigits",
      password_require_special as "passwordRequireSpecial",
      allowed_email_domain as "allowedEmailDomain",
      password_expires_days as "passwordExpiresDays",
      password_history_count as "passwordHistoryCount",
      two_factor_enabled as "twoFactorEnabled",
      two_factor_method as "twoFactorMethod",
      session_idle_timeout_minutes as "sessionIdleTimeoutMinutes",
      max_parallel_sessions as "maxParallelSessions",
      block_on_session_limit as "blockOnSessionLimit",
      failed_attempts_limit as "failedAttemptsLimit",
      lockout_duration_minutes as "lockoutDurationMinutes",
      ip_whitelist_enabled as "ipWhitelistEnabled",
      allowed_ip_addresses as "allowedIpAddresses"
    from security_settings
    where id = true
  `)

  return result.rows[0]
}

export function validatePasswordPolicy(password: string, settings: SecuritySettings) {
  const errors: string[] = []

  if (password.length < settings.passwordMinLength) {
    errors.push(`Минимальная длина пароля: ${settings.passwordMinLength} символов`)
  }

  if (settings.passwordRequireUppercase && !/[A-ZА-ЯЁ]/.test(password)) {
    errors.push('Пароль должен содержать заглавную букву')
  }

  if (settings.passwordRequireDigits && !/\d/.test(password)) {
    errors.push('Пароль должен содержать цифру')
  }

  if (settings.passwordRequireSpecial && !/[^A-Za-zА-Яа-яЁё0-9]/.test(password)) {
    errors.push('Пароль должен содержать спецсимвол')
  }

  return errors
}

export function validateEmailPolicy(email: string, settings: SecuritySettings) {
  const allowedDomain = settings.allowedEmailDomain.trim().toLowerCase()

  if (!allowedDomain) {
    return []
  }

  const [, domain = ''] = email.trim().toLowerCase().split('@')

  if (!domain) {
    return ['Укажите корректный email']
  }

  const normalizedAllowedDomain = allowedDomain.startsWith('@') ? allowedDomain.slice(1) : allowedDomain

  if (normalizedAllowedDomain.includes('.')) {
    if (domain !== normalizedAllowedDomain) {
      return [`Разрешена регистрация только с email в домене @${normalizedAllowedDomain}`]
    }

    return []
  }

  const domainName = domain.split('.')[0] ?? ''

  if (domainName !== normalizedAllowedDomain) {
    return [`Разрешена регистрация только с email в домене @${normalizedAllowedDomain}`]
  }

  return []
}

function normalizeIpAddress(ipAddress: string) {
  const trimmed = ipAddress.trim()
  if (trimmed === '::1') return '127.0.0.1'
  if (trimmed.startsWith('::ffff:')) return trimmed.slice('::ffff:'.length)
  return trimmed
}

function ipv4ToNumber(ipAddress: string) {
  const parts = ipAddress.split('.').map((part) => Number.parseInt(part, 10))
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null
  }

  return parts.reduce((value, part) => (value << 8) + part, 0) >>> 0
}

function matchesIpRule(ipAddress: string, rule: string) {
  const normalizedIp = normalizeIpAddress(ipAddress)
  const normalizedRule = normalizeIpAddress(rule)

  if (!normalizedRule) return false
  if (normalizedRule === '*' || normalizedRule === normalizedIp) return true

  if (normalizedRule.includes('*')) {
    const pattern = `^${normalizedRule.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`
    return new RegExp(pattern).test(normalizedIp)
  }

  if (normalizedRule.includes('/')) {
    const [network, rawPrefix] = normalizedRule.split('/')
    const prefix = Number.parseInt(rawPrefix ?? '', 10)
    const networkNumber = ipv4ToNumber(network ?? '')
    const ipNumber = ipv4ToNumber(normalizedIp)

    if (networkNumber == null || ipNumber == null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      return false
    }

    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
    return (networkNumber & mask) === (ipNumber & mask)
  }

  return false
}

export function validateIpWhitelist(ipAddress: string, settings: SecuritySettings) {
  if (!settings.ipWhitelistEnabled) return []

  const rules = (settings.allowedIpAddresses ?? []).map((item) => item.trim()).filter(Boolean)

  if (rules.length === 0) {
    return ['IP whitelist включен, но список разрешенных адресов пуст']
  }

  if (!rules.some((rule) => matchesIpRule(ipAddress, rule))) {
    return [`IP ${normalizeIpAddress(ipAddress)} не входит в белый список`]
  }

  return []
}

export function getBrowserId(req: Request) {
  const value = parseCookies(req.headers.cookie)[`${config.authCookieName}_browser`]
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) ? value : null
}

export async function createSession(userId: string, req?: Request) {
  const token = crypto.randomBytes(32).toString('base64url')
  const tokenHash = hashToken(token)
  const ipAddress = req ? getClientIp(req) : null
  const userAgent = req?.headers['user-agent'] ?? null
  const browserId = req ? getBrowserId(req) ?? crypto.randomBytes(32).toString('hex') : null
  if (req?.res && browserId) req.res.locals.browserId = browserId
  // Adopt the current session when upgrading an existing browser.
  if (req && getSessionToken(req)) await db.query(`delete from user_sessions where user_id = $1 and token_hash = $2`, [userId, hashToken(getSessionToken(req)!)])

  await db.query(
    `
      insert into user_sessions (user_id, token_hash, expires_at, ip_address, user_agent, browser_id)
      values ($1, $2, now() + ($3::text || ' days')::interval, $4, $5, $6)
      on conflict (user_id, browser_id) do update set token_hash = excluded.token_hash,
        expires_at = excluded.expires_at, ip_address = excluded.ip_address, user_agent = excluded.user_agent,
        created_at = now(), last_seen_at = now()
    `,
    [userId, tokenHash, String(config.authSessionTtlDays), ipAddress, userAgent, browserId],
  )

  return token
}

export async function destroySession(req: Request) {
  const token = getSessionToken(req)
  if (!token) return

  await db.query('delete from user_sessions where token_hash = $1', [hashToken(token)])
}

export async function getSessionContext(req: Request) {
  const token = getSessionToken(req)
  if (!token) return null

  const result = await db.query<AuthenticatedUser & { sessionId: string }>(
    `
      select
        s.id as "sessionId",
        u.id,
        u.full_name as "fullName",
        u.email,
        coalesce(r.name, 'Пользователь') as "position",
        coalesce(r.permissions, '{}'::jsonb) as "permissions"
      from user_sessions s
      join users u on u.id = s.user_id
      left join roles r on r.id = u.role_id
      where s.token_hash = $1
      limit 1
    `,
    [hashToken(token)],
  )

  return result.rows[0] ?? null
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = getSessionToken(req)

    if (!token) {
      res.status(401).json({ message: 'Требуется авторизация' })
      return
    }

    const result = await db.query<AuthenticatedUser>(
      `
        select
          u.id,
          u.avatar_url as "avatarUrl",
          u.full_name as "fullName",
          u.email,
          coalesce(r.name, 'Пользователь') as "position",
          coalesce(r.permissions, '{}'::jsonb) as "permissions"
        from user_sessions s
        join users u on u.id = s.user_id
        left join roles r on r.id = u.role_id
        cross join security_settings ss
        where s.token_hash = $1
          and s.expires_at > now()
          and (
            r.name = 'Администратор'
            or s.last_seen_at > now() - (ss.session_idle_timeout_minutes::text || ' minutes')::interval
          )
          and u.status <> 'blocked'
        limit 1
      `,
      [hashToken(token)],
    )

    const user = result.rows[0]
    if (!user) {
      clearAuthCookie(res)
      res.status(401).json({ message: 'Сессия истекла или недействительна' })
      return
    }

    const settings = await getSecuritySettings()
    const ipErrors = validateIpWhitelist(getClientIp(req), settings)
    if (ipErrors.length > 0 && user.position !== 'Администратор') {
      clearAuthCookie(res)
      res.status(403).json({ message: ipErrors.join('. ') })
      return
    }

    req.authUser = user
    await db.query('update user_sessions set last_seen_at = now() where token_hash = $1', [hashToken(token)])
    next()
  } catch (error) {
    next(error)
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.authUser?.position !== 'Администратор') {
    res.status(403).json({ message: 'Недостаточно прав' })
    return
  }

  next()
}

export function hasPermission(user: AuthenticatedUser | undefined, moduleName: string, action: string) {
  if (!user) return false
  if (user.position === 'Администратор') return true

  const permissions = user.permissions as { all?: boolean } & Record<string, unknown>
  if (permissions.all === true) return true

  const modulePermissions = permissions[moduleName]
  return Array.isArray(modulePermissions) && modulePermissions.includes(action)
}

export function requirePermission(moduleName: string, action: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!hasPermission(req.authUser, moduleName, action)) {
      res.status(403).json({ message: 'Недостаточно прав' })
      return
    }

    next()
  }
}
