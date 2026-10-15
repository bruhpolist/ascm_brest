import { connect, type MqttClient } from 'mqtt'
import { mqttConfig, getMqttOptions, describeMqttError } from './config.js'
import { decodeMessage, saveSample } from './message.js'
import { storeMessage } from './repository.js'
import { isDecodedTopic } from './topics.js'

let client: MqttClient | undefined
let sampleSaved = false
let pending: Promise<void> = Promise.resolve()
const status = {
  enabled: mqttConfig.enabled, connected: false, subscribed: false,
  topic: mqttConfig.topic, lastMessageAt: null as string | null,
  lastStoredAt: null as string | null, lastError: null as string | null,
}

export function getMqttStatus() { return { ...status } }

export function startMqttService() {
  if (!mqttConfig.enabled || client) return
  client = connect(getMqttOptions())
  client.on('connect', () => {
    status.connected = true
    status.lastError = null
    console.log('[MQTT] Соединение установлено')
    client!.subscribe(mqttConfig.topic, { qos: 1 }, (error, grants) => {
      status.subscribed = !error && !!grants?.length && grants.every((grant) => Number(grant.qos) !== 128)
      if (!status.subscribed) {
        status.lastError = 'Брокер отклонил подписку'
        console.error('[MQTT]', status.lastError)
        // Повторное подключение также повторяет подписку.
        client?.stream.destroy()
      } else console.log('[MQTT] Подписка активна:', mqttConfig.topic)
    })
  })
  client.on('reconnect', () => console.log('[MQTT] Повторное подключение'))
  client.on('close', () => { status.connected = false; status.subscribed = false })
  client.on('error', (error) => {
    status.lastError = describeMqttError(error)
    console.error('[MQTT]', status.lastError)
  })

  // handleMessage обеспечивает последовательную обработку без неограниченной очереди Promise.
  client.handleMessage = (packet, done) => {
    pending = (async () => {
      if (!isDecodedTopic(packet.topic)) return
      const payload = Buffer.isBuffer(packet.payload) ? packet.payload : Buffer.from(packet.payload)
      if (payload.length > mqttConfig.maxPayloadBytes) {
        console.warn('[MQTT] Пропущено слишком большое сообщение:', packet.topic)
        return
      }
      const message = decodeMessage(packet.topic, payload, packet)
      status.lastMessageAt = message.receivedAt
      if (mqttConfig.logMessages) console.log('[MQTT] message', JSON.stringify(message))
      if (!sampleSaved) {
        await saveSample(mqttConfig.samplePath, message).then(() => { sampleSaved = true }).catch(() => {
          console.error('[MQTT] Не удалось сохранить JSON-пример')
        })
      }
      await storeMessage(message)
      status.lastStoredAt = message.receivedAt
      status.lastError = null
    })().catch(() => {
      status.lastError = 'Не удалось сохранить MQTT-сообщение в БД'
      console.error('[MQTT]', status.lastError)
    })
    void pending.then(() => done())
  }
}

export async function stopMqttService() {
  if (client) await client.endAsync(true)
  await pending
  client = undefined
  status.connected = false
  status.subscribed = false
}
