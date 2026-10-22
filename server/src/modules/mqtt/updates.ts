import { broadcastRealtime } from '../../realtime.js'

const topics = new Set<string>()
let statusChanged = false
let timer: ReturnType<typeof setTimeout> | undefined

function schedule() {
  if (timer) return
  timer = setTimeout(() => {
    timer = undefined
    if (topics.size) {
      const changed = [...topics]
      topics.clear()
      broadcastRealtime({ type: 'mqtt:changed', topics: changed })
    }
    if (statusChanged) {
      statusChanged = false
      broadcastRealtime({ type: 'mqtt:status' })
    }
  }, 100)
  timer.unref()
}

export function queueMqttChange(deviceTopic: string, sourceTopic: string) {
  topics.add(deviceTopic)
  topics.add(sourceTopic)
  schedule()
}

export function queueMqttStatus() {
  statusChanged = true
  schedule()
}
