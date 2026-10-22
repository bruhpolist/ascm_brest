import type { RealtimeEvent } from '../../../shared/api/http'

export function shouldRefreshMqttResource(path: string, event: RealtimeEvent) {
  if (event.type === 'realtime:ready') return true
  if (event.type === 'mqtt:status') return path.startsWith('/mqtt/devices') || path.startsWith('/mqtt/status')
  if (event.type !== 'mqtt:changed') return false
  const topic = new URLSearchParams(path.split('?')[1]).get('topic')
  return !topic || event.topics.includes(topic)
}
