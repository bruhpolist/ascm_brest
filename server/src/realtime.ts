import type http from 'node:http'
import crypto from 'node:crypto'
import { WebSocketServer, type WebSocket } from 'ws'
import { config } from './config.js'
import { db } from './db.js'

type RealtimeEvent =
  | {
      type: 'auth:changed'
      reason?: 'account_blocked' | 'idle_timeout' | 'session_terminated_by_admin'
      userId?: string
    }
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

async function getSocketUserId(cookieHeader: string | undefined) {
  const token = parseCookies(cookieHeader)[config.authCookieName]
  if (!token) return null

  const result = await db.query<{ userId: string }>(
    `
      select user_id as "userId"
      from user_sessions
      where token_hash = $1
        and expires_at > now()
      limit 1
    `,
    [hashToken(token)],
  )

  return result.rows[0]?.userId ?? null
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
  const wss = new WebSocketServer({ server, path: '/ws' })

  wss.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code !== 'EADDRINUSE') {
      console.error('Ошибка WebSocket-сервера', error)
    }
  })

  wss.on('connection', async (socket, request) => {
    const userId = await getSocketUserId(request.headers.cookie).catch(() => null)
    clients.add(socket)
    if (userId) {
      addUserClient(userId, socket)
    }

    socket.on('close', () => {
      clients.delete(socket)
      removeUserClient(userId, socket)
    })
    socket.on('error', () => {
      clients.delete(socket)
      removeUserClient(userId, socket)
    })
  })
}

export function broadcastRealtime(event: RealtimeEvent) {
  const payload = JSON.stringify(event)

  for (const client of clients) {
    if (client.readyState === client.OPEN) {
      client.send(payload)
    }
  }
}

export function broadcastRealtimeToUser(userId: string, event: RealtimeEvent) {
  const payload = JSON.stringify(event)
  const sockets = userClients.get(userId)
  if (!sockets) return

  for (const client of sockets) {
    if (client.readyState === client.OPEN) {
      client.send(payload)
    }
  }
}
