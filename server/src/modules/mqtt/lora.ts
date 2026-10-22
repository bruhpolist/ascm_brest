import type { MqttMessage } from './message.js'

type Payload = Record<string, unknown>
export function loraObject(value: unknown): Payload {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Payload : {}
}

// Периодические пакеты EM300-TH: официальный EM300-TH User Guide, раздел Uplink.
// https://resource.milesight.com/milesight/iot/document/em300-th-user-guide-en.pdf
export function decodeEm300Th(data: string): Payload {
  if (!data || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data)) return {}
  const bytes = Buffer.from(data, 'base64')
  const values: Payload = {}
  for (let offset = 0; offset + 1 < bytes.length;) {
    const channel = bytes[offset++], type = bytes[offset++]
    if (channel === 1 && type === 0x75 && offset < bytes.length) values.battery = bytes[offset++]
    else if (channel === 3 && type === 0x67 && offset + 1 < bytes.length) {
      values.temperature = bytes.readInt16LE(offset) / 10; offset += 2
    } else if (channel === 4 && type === 0x68 && offset < bytes.length) values.humidity = bytes[offset++] / 2
    else break // Не пытаемся угадать длину неизвестного канала или модель другого прибора.
  }
  return values
}

export function normalizeLoraMessage(message: MqttMessage) {
  const parts = message.topic.split('/').filter(Boolean)
  const tail = parts.slice(parts.indexOf('lora') + 1)
  const original = loraObject(message.parsedPayload)
  const id = typeof original.devEUI === 'string' ? original.devEUI : typeof original.deviceId === 'string' ? original.deviceId : tail.length >= 2 ? tail.at(-1)! : undefined
  const deviceTopic = id ? `lora/${id}` : message.topic
  let payload: Payload = { ...original }
  if (typeof message.parsedPayload === 'number' && Number.isFinite(message.parsedPayload) && tail.length >= 2) {
    payload = { [tail.at(-2)!]: message.parsedPayload }
  }
  if (id) payload.devEUI = id
  if (typeof original.deviceName === 'string' && /^EM300-TH(?:$|[_ -])/i.test(original.deviceName)
    && original.fPort === 85 && typeof original.data === 'string') {
    payload = { ...decodeEm300Th(original.data), ...payload }
  }
  return { deviceTopic, payload }
}
