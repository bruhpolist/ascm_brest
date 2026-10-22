export function mqttNotificationTarget(payload?: Record<string, unknown> | null) {
  const topic = payload?.mqttTopic
  return typeof topic === 'string' && topic.startsWith('lora/')
    ? `/mqtt-telemetry/devices/${encodeURIComponent(topic)}` : undefined
}
