import type http from 'node:http'
import crypto from 'node:crypto'
import { WebSocketServer, type WebSocket } from 'ws'
import { config } from './config.js'
import { db } from './db.js'
import { getSecuritySettings, validateIpWhitelist } from './auth.js'

type RealtimeEvent =
  | {
      type: 'auth:changed'
      reason?: 'account_blocked' | 'idle_timeout' | 'session_terminated_by_admin'
      userId?: string
    }
  | { type: 'realtime:ready' }
  | { type: 'mqtt:changed'; topics: string[] }
  | { type: 'mqtt:status' }
  | { type: 'mqtt:ai-changed' }
  | { type: 'security:changed' }
  | { type: 'sessions:changed'; userId?: string }
  | { type: 'alarms:changed' }
  | { type: 'logs:changed'; scope?: 'auth' | 'audit' }
  | { type: 'system-events:changed' }
  | { type: 'repairs:changed' }
  | { type: 'service-requests:changed' }
  | { type: 'warnings:changed' }
  | { type: 'analytics-settings:changed' }
  | { type: 'statistics-ai-analysis:changed' }
  | {
      type: 'notifications:new'
      notification: {
        targetUrl?: string
        id: string
        alarmId: string | null
        repairId: string | null
        title: string
        message: string
        priority: string
        notificationType: string
        createdAt: string
      }
      unreadCount: number
      userId: string
    }

const clients = new Set<WebSocket>()
const userClients = new Map<string, Set<WebSocket>>()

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

async function getSocketUserId(cookieHeader: string | undefined, ipAddress: string) {
  const token = parseCookies(cookieHeader)[config.authCookieName]
  if (!token) return null

  const result = await db.query<{ userId: string; admin: boolean }>(
    `
      select s.user_id as "userId", r.name = 'Администратор' as admin
      from user_sessions s
      join users u on u.id = s.user_id
      left join roles r on r.id = u.role_id
      cross join security_settings ss
      where s.token_hash = $1
        and s.expires_at > now()
        and u.status <> 'blocked'
        and (r.name = 'Администратор' or
          s.last_seen_at > now() - (ss.session_idle_timeout_minutes::text || ' minutes')::interval)
      limit 1
    `,
    [hashToken(token)],
  )

  const user = result.rows[0]
  if (!user) return null
  if (!user.admin && validateIpWhitelist(ipAddress, await getSecuritySettings()).length) return null
  return user.userId
}

function addUserClient(userId: string, socket: WebSocket) {
  const sockets = userClients.get(userId) ?? new Set<WebSocket>()
  sockets.add(socket)
  userClients.set(userId, sockets)
}

function removeUserClient(userId: string | null, socket: WebSocket) {
  if (!userId) return
  const sockets = userClients.get(userId)
  if (!sockets) return
  sockets.delete(socket)
  if (sockets.size === 0) {
    userClients.delete(userId)
  }
}

export function initRealtime(server: http.Server) {
  const wss = new WebSocketServer({
    server, path: '/ws', maxPayload: 16384,
    verifyClient: ({ origin }: { origin: string }) => !origin || origin === config.clientOrigin,
  })
  const alive = new Set<WebSocket>()
  const heartbeat = setInterval(() => {
    for (const socket of clients) {
      if (!alive.delete(socket)) { socket.terminate(); continue }
      socket.ping()
    }
  }, 30000)
  heartbeat.unref()
  wss.on('close', () => clearInterval(heartbeat))

  wss.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code !== 'EADDRINUSE') {
      console.error('Ошибка WebSocket-сервера', error)
    }
  })

  wss.on('connection', async (socket, request) => {
    const forwarded = request.headers['x-forwarded-for']
    const ipAddress = (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() || request.socket.remoteAddress || 'unknown'
    let userId: string | null = null
    const cleanup = () => {
      clients.delete(socket)
      alive.delete(socket)
      removeUserClient(userId, socket)
    }
    socket.on('close', cleanup)
    socket.on('error', cleanup)
    socket.on('pong', () => alive.add(socket))
    userId = await getSocketUserId(request.headers.cookie, ipAddress).catch(() => null)
    if (socket.readyState !== socket.OPEN) return
    if (!userId) { socket.close(4001, 'Authentication required'); return }
    clients.add(socket)
    alive.add(socket)
    addUserClient(userId, socket)
    // Ready отправляется после авторизации; клиент пересинхронизируется через REST.
    socket.send(JSON.stringify({ type: 'realtime:ready' }))
    const checkSession = setInterval(() => {
      void getSocketUserId(request.headers.cookie, ipAddress).then((currentUserId) => {
        if (currentUserId !== userId) {
          cleanup()
          if (socket.readyState === socket.OPEN) socket.send(JSON.stringify({ type: 'auth:changed' }))
          socket.close(4001, 'Session expired')
        }
      }).catch(() => { cleanup(); socket.close(1011, 'Session check failed') })
    }, 30000)
    checkSession.unref()
    socket.once('close', () => clearInterval(checkSession))
  })
  return wss
}

export function broadcastRealtime(event: RealtimeEvent) {
  const payload = JSON.stringify(event)

  for (const client of clients) {
    if (client.readyState === client.OPEN) {
      if (client.bufferedAmount > 262144) client.close(1013, 'Slow connection')
      else client.send(payload)
    }
  }
}

export function broadcastRealtimeToUser(userId: string, event: RealtimeEvent) {
  const payload = JSON.stringify(event)
  const sockets = userClients.get(userId)
  if (!sockets) return

  for (const client of sockets) {
    if (client.readyState === client.OPEN) {
      if (client.bufferedAmount > 262144) client.close(1013, 'Slow connection')
      else client.send(payload)
    }
  }
}
