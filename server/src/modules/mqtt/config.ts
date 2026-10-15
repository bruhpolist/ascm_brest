import '../../config.js'

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value ?? fallback)
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new Error('Некорректное числовое значение MQTT config')
  return parsed
}

// Существующие STAND_* продолжают работать без копирования секретов.
export const mqttConfig = {
  enabled: process.env.MQTT_ENABLED !== 'false' && Boolean(process.env.MQTT_HOST ?? process.env.STAND_IP),
  host: process.env.MQTT_HOST ?? process.env.STAND_IP ?? '',
  port: positiveInteger(process.env.MQTT_PORT ?? process.env.STAND_PORT, 1883),
  protocol: (process.env.MQTT_PROTOCOL ?? process.env.STAND_PROTOCOL ?? 'mqtt').toLowerCase(),
  username: process.env.MQTT_USER ?? process.env.STAND_NAME,
  password: process.env.MQTT_PASSWORD ?? process.env.STAND_PASS,
  topic: process.env.MQTT_TOPIC ?? '#',
  reconnectPeriod: positiveInteger(process.env.MQTT_RECONNECT_MS, 5000),
  connectTimeout: positiveInteger(process.env.MQTT_CONNECT_TIMEOUT_MS, 10000),
  maxPayloadBytes: positiveInteger(process.env.MQTT_MAX_PAYLOAD_BYTES, 1048576),
  logMessages: process.env.MQTT_LOG_MESSAGES !== 'false',
  samplePath: process.env.MQTT_SAMPLE_PATH ?? '/tmp/ascm-mqtt-sample.json',
}

export function getMqttOptions() {
  if (!mqttConfig.host || !['mqtt', 'mqtts'].includes(mqttConfig.protocol) || mqttConfig.port > 65535) {
    throw new Error('Проверьте MQTT_HOST/STAND_IP, MQTT_PORT/STAND_PORT и MQTT_PROTOCOL')
  }
  return {
    host: mqttConfig.host,
    port: mqttConfig.port,
    protocol: mqttConfig.protocol as 'mqtt' | 'mqtts',
    username: mqttConfig.username,
    password: mqttConfig.password,
    reconnectPeriod: mqttConfig.reconnectPeriod,
    connectTimeout: mqttConfig.connectTimeout,
    clean: true,
    resubscribe: false,
    reconnectOnConnackError: true,
  }
}

export function describeMqttError(error: Error & { code?: string | number }) {
  const code = String(error.code ?? '')
  if (code === '4' || code === '134') return 'MQTT-брокер отклонил логин или пароль'
  if (code === '5' || code === '135') return 'MQTT-брокер отказал в авторизации (Not authorized)'
  if (code === 'ECONNREFUSED') return 'TCP-соединение отклонено (ECONNREFUSED)'
  if (code === 'ETIMEDOUT') return 'Истекло время подключения (ETIMEDOUT)'
  return `Ошибка подключения к MQTT-брокеру${/^[A-Z0-9_]+$/.test(code) ? ` (${code})` : ''}`
}
