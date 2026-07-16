import { Router } from 'express'
import { db } from './db.js'

export const apiRouter = Router()

apiRouter.get('/roles', async (_req, res, next) => {
  try {
    const result = await db.query(`
      select id, name, description, permissions, created_at as "createdAt", updated_at as "updatedAt"
      from roles
      order by name
    `)
    res.json(result.rows)
  } catch (error) {
    next(error)
  }
})

apiRouter.post('/roles', async (req, res, next) => {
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

apiRouter.get('/users', async (_req, res, next) => {
  try {
    const result = await db.query(`
      select
        u.id,
        u.full_name as "fullName",
        u.email,
        u.status,
        u.last_login_at as "lastLoginAt",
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

apiRouter.get('/logs', async (req, res, next) => {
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
