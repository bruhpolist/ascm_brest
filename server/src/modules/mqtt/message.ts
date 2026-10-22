import { writeFile, rename, unlink } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { isUtf8 } from 'node:buffer'
import { isLoraTopic } from './topics.js'

// Пустые публикации не являются измерениями. Ноль ("0") — полноценное значение.
export function shouldStoreMqttMessage(topic: string, rawPayload: string) {
  return isLoraTopic(topic) && !/(^|\/)decoded(\/|$)/.test(topic) && rawPayload.trim().length > 0
}

export function decodeMessage(topic: string, payload: Buffer, packet: { qos: number; retain: boolean }) {
  const encoding = isUtf8(payload) ? 'utf8' : 'base64'
  const rawPayload = payload.toString(encoding)
  let parsedPayload: unknown = null
  if (encoding === 'utf8') {
    try { parsedPayload = JSON.parse(rawPayload) } catch { /* Текстовые сообщения тоже допустимы. */ }
  }
  return {
    topic, rawPayload, encoding, parsedPayload,
    qos: packet.qos, retained: packet.retain,
    receivedAt: new Date().toISOString(),
  }
}

export type MqttMessage = ReturnType<typeof decodeMessage>

export async function saveSample(path: string, value: unknown) {
  const temporaryPath = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
    await rename(temporaryPath, path)
  } finally {
    await unlink(temporaryPath).catch(() => undefined)
  }
}
