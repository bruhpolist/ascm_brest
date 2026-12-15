const configuredApi = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '/api' : 'http://localhost:4000/api')
const API_URL = new URL(configuredApi, window.location.origin).href.replace(/\/$/, '')
const WS_URL = API_URL.replace(/^http/, 'ws').replace(/\/api$/, '/ws')

type ApiFetchOptions = RequestInit & {
  json?: unknown
}

export class ApiError extends Error {
  data: unknown
  status: number

  constructor(message: string, status: number, data: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

export type RealtimeEvent =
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
        status: string
        createdAt: string
      }
      unreadCount: number
      userId: string
    }

export function connectRealtime(onMessage: (event: RealtimeEvent) => void) {
  let socket: WebSocket | null = null
  let reconnectTimer: number | undefined
  let isClosed = false

  function connect() {
    socket = new WebSocket(WS_URL)

    socket.addEventListener('message', (event) => {
      try {
        onMessage(JSON.parse(event.data) as RealtimeEvent)
      } catch {
        // Ignore malformed realtime messages.
      }
    })

    socket.addEventListener('close', () => {
      if (!isClosed) {
        reconnectTimer = window.setTimeout(connect, 1500)
      }
    })
  }

  connect()

  return () => {
    isClosed = true
    window.clearTimeout(reconnectTimer)
    socket?.close()
  }
}

export async function apiFetch<T>(path: string, { json, headers, ...options }: ApiFetchOptions = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: json ? JSON.stringify(json) : options.body,
  })

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { message?: string } | null
    throw new ApiError(errorBody?.message ?? 'Ошибка запроса', response.status, errorBody)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}
