import type http from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'

type RealtimeEvent =
  | {
      type: 'auth:changed'
      reason?: 'account_blocked' | 'idle_timeout' | 'session_terminated_by_admin'
      userId?: string
    }
  | { type: 'security:changed' }
  | { type: 'sessions:changed'; userId?: string }
  | { type: 'alarms:changed' }
  | { type: 'repairs:changed' }
  | { type: 'warnings:changed' }

const clients = new Set<WebSocket>()

export function initRealtime(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws' })

  wss.on('connection', (socket) => {
    clients.add(socket)
    socket.on('close', () => clients.delete(socket))
    socket.on('error', () => clients.delete(socket))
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
