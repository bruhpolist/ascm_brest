import { Router } from 'express'
import {
  clearAuthCookie,
  createSession,
  destroySession,
  getClientIp,
  getSecuritySettings,
  requireAdmin,
  requireAuth,
  setAuthCookie,
  validatePasswordPolicy,
} from './auth.js'
import { db } from './db.js'

export const apiRouter = Router()

function mapUser(row: { id: string; fullName: string; email: string; position: string }) {
  const [firstName = '', ...lastNameParts] = row.fullName.trim().split(/\s+/)

  return {
    id: row.id,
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
          full_name as "fullName",
          email,
          coalesce((select name from selected_role), 'Пользователь') as "position"
      `,
      [fullName.trim(), email.trim(), password, roleName],
    )

    const user = result.rows[0]
    const token = await createSession(user.id, req)
    setAuthCookie(res, token)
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

    const block = await db.query<{ blockedUntil: string }>(
      `
        select blocked_until as "blockedUntil"
        from auth_ip_blocks
        where ip_address = $1
          and (email = $2 or email is null)
          and blocked_until > now()
        order by blocked_until desc
        limit 1
      `,
      [ipAddress, email],
    )

    if (block.rows[0]) {
      res.status(423).json({ message: 'Вход временно заблокирован' })
      return
    }

    const result = await db.query<{ id: string; fullName: string; email: string; position: string }>(
      `
        select
          u.id,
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
            insert into auth_ip_blocks (ip_address, email, reason, blocked_until)
            values ($1, $2, 'failed_attempts', now() + ($3::text || ' minutes')::interval)
          `,
          [ipAddress, email, String(settings.lockoutDurationMinutes)],
        )
        await db.query('delete from auth_failed_attempts where ip_address = $1 and email = $2', [ipAddress, email])
      }

      res.status(401).json({ message: 'Неверный email или пароль' })
      return
    }

    const activeSessions = await db.query<{ count: string }>(
      `
        select count(*)::text as count
        from user_sessions
        where user_id = $1 and expires_at > now()
      `,
      [user.id],
    )

    if (Number(activeSessions.rows[0]?.count ?? 0) >= settings.maxParallelSessions) {
      if (settings.blockOnSessionLimit) {
        await db.query(
          `
            insert into auth_ip_blocks (ip_address, email, reason, blocked_until)
            values ($1, $2, 'session_limit', now() + ($3::text || ' minutes')::interval)
          `,
          [ipAddress, email, String(settings.lockoutDurationMinutes)],
        )
      }

      res.status(429).json({ message: 'Превышен лимит сессий' })
      return
    }

    await db.query('delete from auth_failed_attempts where ip_address = $1 and email = $2', [ipAddress, email])
    await db.query('update users set last_login_at = now(), updated_at = now() where id = $1', [user.id])
    const token = await createSession(user.id, req)
    setAuthCookie(res, token)
    res.json({ user: mapUser(user) })
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: mapUser(req.authUser!) })
})

apiRouter.post('/auth/logout', async (req, res, next) => {
  try {
    await destroySession(req)
    clearAuthCookie(res)
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.use(requireAuth)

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

    res.json({ ...result.rows[0], color: mapRoleColor(result.rows[0].name) })
  } catch (error) {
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
            and s.last_seen_at > now() - (ss.session_idle_timeout_minutes::text || ' minutes')::interval
        ) as "isOnline",
        r.id as "roleId",
        r.name as "roleName"
      from users u
      left join roles r on r.id = u.role_id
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

    res.status(201).json({ id: result.rows[0].id })
  } catch (error) {
    next(error)
  }
})

apiRouter.put('/users/:id', requireAdmin, async (req, res, next) => {
  try {
    const { fullName, email, roleId, status } = req.body

    if (req.params.id === req.authUser?.id && status === 'blocked') {
      res.status(400).json({ message: 'Нельзя заблокировать текущего пользователя' })
      return
    }

    const result = await db.query(
      `
        update users
        set full_name = $2,
            email = lower($3),
            role_id = $4,
            status = $5,
            updated_at = now()
        where id = $1
        returning id
      `,
      [req.params.id, fullName, email, roleId, status],
    )

    if (!result.rows[0]) {
      res.status(404).json({ message: 'Пользователь не найден' })
      return
    }

    res.json({ id: result.rows[0].id })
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
            password_expires_days = $5,
            password_history_count = $6,
            two_factor_enabled = $7,
            two_factor_method = $8,
            session_idle_timeout_minutes = $9,
            max_parallel_sessions = $10,
            block_on_session_limit = $11,
            failed_attempts_limit = $12,
            lockout_duration_minutes = $13,
            ip_whitelist_enabled = $14,
            updated_at = now()
        where id = true
        returning id
      `,
      [
        settings.passwordMinLength,
        settings.passwordRequireUppercase,
        settings.passwordRequireDigits,
        settings.passwordRequireSpecial,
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

    res.json(await getSecuritySettings())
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

apiRouter.delete('/security/sessions', requireAdmin, async (_req, res, next) => {
  try {
    await db.query('delete from user_sessions')
    res.status(204).end()
  } catch (error) {
    next(error)
  }
})

apiRouter.delete('/security/sessions/:id', requireAdmin, async (req, res, next) => {
  try {
    await db.query('delete from user_sessions where id = $1', [req.params.id])
    res.status(204).end()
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

apiRouter.get('/logs', requireAdmin, async (req, res, next) => {
  try {
    const period = typeof req.query.period === 'string' ? req.query.period : ''
    const user = typeof req.query.user === 'string' ? req.query.user : ''
    const eventType = typeof req.query.eventType === 'string' ? req.query.eventType : ''
    const object = typeof req.query.object === 'string' ? req.query.object : ''
    const params: string[] = []
    const filters: string[] = ['l.audit_number is not null']

    if (period === 'today') {
      filters.push(`l.created_at >= date_trunc('day', now())`)
    }

    if (period === '7d') {
      filters.push(`l.created_at >= now() - interval '7 days'`)
    }

    if (period === '30d') {
      filters.push(`l.created_at >= now() - interval '30 days'`)
    }

    if (user && user !== 'all') {
      params.push(user)
      filters.push(`l.actor_login = $${params.length}`)
    }

    if (eventType && eventType !== 'all') {
      params.push(eventType)
      filters.push(`l.action = $${params.length}`)
    }

    if (object && object !== 'all') {
      params.push(object)
      filters.push(`l.object_name = $${params.length}`)
    }

    const result = await db.query(
      `
        select
          l.id,
          l.audit_number as "auditId",
          l.entity_type as "entityType",
          l.entity_id as "entityId",
          l.action as "event",
          l.message,
          l.object_name as "object",
          l.ip_address as "ipAddress",
          l.status,
          l.severity,
          l.created_at as "createdAt",
          l.actor_login as "user",
          u.full_name as "userName",
          u.email as "userEmail"
        from logs l
        left join users u on u.id = l.user_id
        ${filters.length ? `where ${filters.join(' and ')}` : ''}
        order by l.created_at desc, l.audit_number desc nulls last
        limit 100
      `,
      params,
    )
    res.json(result.rows)
  } catch (error) {
    next(error)
  }
})
