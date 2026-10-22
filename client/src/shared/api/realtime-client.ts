export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected'

// Один транспорт для всех подписчиков вкладки. Отдельный модуль также позволяет
// проверять переподключение без DOM/React и без реального брокера.
export function createRealtimeClient<T extends { type: string }>(url: string) {
  const listeners = new Set<(event: T) => void>()
  const statusListeners = new Set<() => void>()
  let status: RealtimeStatus = 'disconnected'
  let socket: WebSocket | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  const setStatus = (next: RealtimeStatus) => {
    if (status === next) return
    status = next
    statusListeners.forEach((listener) => listener())
  }
  function connect() {
    if (socket || !listeners.size) return
    setStatus('connecting')
    const current = new WebSocket(url)
    socket = current
    current.addEventListener('message', (message) => {
      if (socket !== current) return
      let event: T
      try { event = JSON.parse(String(message.data)) as T } catch { return }
      if (!event || typeof event.type !== 'string') return
      if (event.type === 'realtime:ready') { attempts = 0; setStatus('connected') }
      for (const listener of listeners) {
        try { listener(event) } catch { /* Ошибка подписчика не блокирует остальных. */ }
      }
    })
    current.addEventListener('close', (event) => {
      if (socket !== current) return
      socket = undefined
      setStatus('disconnected')
      // После входа AuthProvider явно перезапускает соединение с новой cookie.
      if (event.code === 4001 || !listeners.size) return
      timer = setTimeout(() => { timer = undefined; connect() }, Math.min(30000, 1500 * 2 ** Math.min(attempts++, 5)))
    })
  }
  function stop() {
    clearTimeout(timer)
    timer = undefined
    const previous = socket
    socket = undefined
    previous?.close()
    setStatus('disconnected')
  }
  return {
    subscribe(listener: (event: T) => void) {
      listeners.add(listener)
      connect()
      return () => { listeners.delete(listener); if (!listeners.size) stop() }
    },
    subscribeStatus(listener: () => void) {
      statusListeners.add(listener)
      return () => { statusListeners.delete(listener) }
    },
    getStatus: () => status,
    restart() { stop(); attempts = 0; connect() },
  }
}
