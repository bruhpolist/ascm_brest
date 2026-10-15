import { connect } from 'mqtt'
import { getMqttOptions, mqttConfig, describeMqttError } from './config.js'
import { decodeMessage, saveSample } from './message.js'
import { isDecodedTopic } from './topics.js'

// Отдельная диагностика брокера: БД и запущенный HTTP-сервер не нужны.
const timeoutMs = Number(process.env.MQTT_CAPTURE_TIMEOUT_MS ?? 60000)
if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) throw new Error('Некорректный MQTT_CAPTURE_TIMEOUT_MS')
const client = connect({ ...getMqttOptions(), reconnectPeriod: 0 })
let finished = false
const timer = setTimeout(() => { void finish(null, 'За время ожидания сообщение из топика decoded не получено') }, timeoutMs)

async function finish(message: ReturnType<typeof decodeMessage> | null, error?: string) {
  if (finished) return
  finished = true
  clearTimeout(timer)
  try {
    await saveSample(mqttConfig.samplePath, message ?? {
      captured: false, checkedAt: new Date().toISOString(), error,
      broker: { host: mqttConfig.host, port: mqttConfig.port, topic: mqttConfig.topic },
    })
    console.log(message ? 'Реальное сообщение сохранено:' : 'Диагностика без сообщения сохранена:', mqttConfig.samplePath)
    process.exitCode = message ? 0 : 1
  } catch {
    console.error('Не удалось записать JSON-файл')
    process.exitCode = 1
  } finally { await client.endAsync(true) }
}

client.on('connect', () => {
  console.log('[MQTT] Подключено; ожидание сообщения')
  client.subscribe(mqttConfig.topic, { qos: 1 }, (error, grants) => {
    if (error || !grants?.length || grants.some((grant) => Number(grant.qos) === 128)) {
      void finish(null, 'Брокер отклонил подписку')
    }
  })
})
client.on('message', (topic, payload, packet) => {
  if (!isDecodedTopic(topic)) return
  if (payload.length <= mqttConfig.maxPayloadBytes) void finish(decodeMessage(topic, payload, packet))
})
client.on('error', (error) => {
  void finish(null, describeMqttError(error))
})
process.once('SIGINT', () => { void finish(null, 'Захват остановлен') })
process.once('SIGTERM', () => { void finish(null, 'Захват остановлен') })
