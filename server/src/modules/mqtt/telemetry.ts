import { isLoraTopic } from './topics.js'
import type { MetricLimits } from './limits.js'
type Payload = Record<string, unknown>
export type DeviceField = { key: string; label: string; unit: string; value: number | string; updatedAt: string; chart: boolean; numericValue?: number; limits?: MetricLimits; isCritical?: boolean }
export type DeviceState = {
  topic: string; deviceId: string; name: string; lastReceivedAt: string; retained: boolean; fields: DeviceField[]; senderTime?: string
}

// Исключён пользователем: старый EM300-TH_ServerRoom из конверта /lora.
// История источника остаётся доступной, скрываем только карточку и графики.
export const excludedLoraDeviceTopics = ['lora/24e124136056a19a']
export function isVisibleLoraDevice(device: DeviceState) {
  return device.fields.length > 0 && !excludedLoraDeviceTopics.includes(device.topic.toLowerCase())
}

const definitions: Record<string, { key?: string; label: string; unit: string; chart?: boolean }> = {
  temperature: { label: 'Температура', unit: '°C' },
  humidity: { label: 'Влажность', unit: '%' },
  pressure: { label: 'Атмосферное давление', unit: 'гПа' },
  level_mm: { label: 'Уровень воды', unit: 'мм' },
  distance_mm: { label: 'Расстояние до воды', unit: 'мм' },
  co2: { label: 'CO₂', unit: 'ppm' },
  pm1_0: { key: 'pm1', label: 'PM1.0', unit: 'мкг/м³' },
  pm25: { key: 'pm2_5', label: 'PM2.5', unit: 'мкг/м³' },
  pm2_5: { label: 'PM2.5', unit: 'мкг/м³' },
  pm10: { label: 'PM10', unit: 'мкг/м³' },
  water: { label: 'Объём воды', unit: 'м³' },
  distance: { label: 'Расстояние (единица источника)', unit: '' },
  pulse_conv: { label: 'Преобразованные импульсы', unit: '' },
  radar_signal_rssi: { label: 'Сигнал радара (единица источника)', unit: '' },
  active_power: { label: 'Активная мощность (единица источника)', unit: '' },
  power_consumption: { label: 'Потребление энергии (единица источника)', unit: '' },
  power_factor: { label: 'Коэффициент мощности (единица источника)', unit: '' },
  voltage: { label: 'Напряжение (единица источника)', unit: '' },
  battery: { label: 'Заряд батареи', unit: '%' },
  light_level: { label: 'Уровень освещённости', unit: 'уровень' },
  vaping_index: { label: 'Индекс испарений', unit: '' },
  hcho: { label: 'HCHO (значение декодера)', unit: '' },
}
const statusLabels: Record<string, string> = { alarm: 'Сигнал тревоги', buzzer: 'Звуковой сигнал', tamper: 'Датчик вскрытия', pir: 'Движение', socket_status: 'Состояние розетки', position: 'Положение датчика' }
const metadata = new Set(['devEUI', 'device', 'deviceId', 'deviceName', 'time', 'timestamp', 'fCnt', 'fPort', 'applicationID'])

export function describeMetric(rawKey: string, topic: string) {
  if (metadata.has(rawKey) || rawKey in statusLabels) return null
  // Этот EUI идентифицирован в сохранённых decoded/em411-rdl сообщениях:
  // distance_mm ≈ 378 соответствует lora/distance ≈ 377. Профиль не переносим на другие приборы.
  if (isLoraTopic(topic) && rawKey === 'distance' && topic.split('/').at(-1)?.toLowerCase() === '24e124626f457204') {
    return { key: 'distance', label: 'Расстояние до воды', unit: 'мм', chart: true }
  }
  // Скалярное показание стенда приходит в кПа. Клиент показывает его в барах,
  // но в БД и порогах сохраняется исходное значение без пересчёта.
  if (isLoraTopic(topic) && rawKey === 'pressure') return { key: 'pressure', label: 'Давление', unit: 'кПа', chart: true }
  if (rawKey === 'tvoc') {
    // У AM319 возможны разные режимы TVOC; их нельзя объединять с концентрацией GS601.
    return /(^|\/)gs601(\/|$)/i.test(topic)
      ? { key: 'tvoc', label: 'TVOC', unit: 'мкг/м³', chart: true }
      : { key: 'tvoc_am319', label: 'TVOC (значение декодера)', unit: '', chart: true }
  }
  const definition = definitions[rawKey] ?? { label: rawKey, unit: '' }
  return { key: definition.key ?? rawKey, label: definition.label, unit: definition.unit, chart: definition.chart !== false }
}

export function buildDeviceState(row: { topic: string; payload: Payload; fieldTimes: Record<string, string>; receivedAt: string; retained: boolean }): DeviceState {
  const { payload, topic } = row
  const parts = topic.split('/').filter(Boolean)
  const id = String(payload.devEUI ?? payload.deviceId ?? parts.at(-1) ?? topic)
  const model = String(payload.deviceName ?? payload.device ?? (parts.at(-2) === 'lora' ? 'LoRa-устройство' : parts.at(-2)?.toUpperCase()) ?? 'Устройство')
  const fields: DeviceField[] = []
  for (const [rawKey, value] of Object.entries(payload)) {
    const updatedAt = row.fieldTimes[rawKey] ?? row.receivedAt
    if (rawKey in statusLabels && (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean')) {
      const label = rawKey === 'socket_status' ? (value === 1 ? 'Включена' : value === 0 ? 'Выключена' : String(value))
        : rawKey === 'position' ? String(value)
        : rawKey === 'pir' ? (value === 'idle' || value === 0 ? 'Нет движения' : value === 'trigger' || value === 'occupied' || value === 1 ? 'Обнаружено' : String(value))
        : value === 0 || value === false ? 'Нет срабатывания' : value === 1 || value === true ? 'Активен' : String(value)
      fields.push({ key: rawKey, label: statusLabels[rawKey], unit: '', value: label, chart: false, updatedAt,
        ...(typeof value === 'number' ? { numericValue: value } : typeof value === 'boolean' ? { numericValue: Number(value) } : {}) })
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      const metric = describeMetric(rawKey, topic)
      if (metric) fields.push({ ...metric, value, updatedAt })
    }
  }
  fields.sort((a, b) => {
    const order = ['temperature', 'pressure', 'level_mm', 'humidity']
    return (order.includes(a.key) ? order.indexOf(a.key) : 100) - (order.includes(b.key) ? order.indexOf(b.key) : 100)
  })
  return { topic, deviceId: id, name: model, lastReceivedAt: row.receivedAt, retained: row.retained, fields, ...(typeof payload.time === 'string' ? { senderTime: payload.time } : {}) }
}

export const historyPeriods = {
  '15m': 15 * 60, hour: 3600, '6h': 6 * 3600,
  day: 86400, week: 7 * 86400, month: 30 * 86400,
} as const
export type HistoryPeriod = keyof typeof historyPeriods | 'custom'
export const maxHistorySeconds = 366 * 86400

export function historyRange(period: HistoryPeriod, end = new Date(), start?: Date) {
  const to = end.getTime()
  const from = period === 'custom' ? start?.getTime() : to - historyPeriods[period] * 1000
  const seconds = (to - (from ?? NaN)) / 1000
  if (!Number.isFinite(to) || !Number.isFinite(from) || seconds < 1 || seconds > maxHistorySeconds) {
    throw new RangeError('Выберите интервал от 1 секунды до 366 дней; начало должно быть раньше конца')
  }
  // Ограничиваем объём графика примерно 360 точками, сохраняя детализацию коротких интервалов.
  const buckets = [1, 5, 10, 30, 60, 300, 900, 1800, 3600, 7200, 21600, 86400]
  const bucketSeconds = buckets.find((bucket) => bucket >= seconds / 360) ?? 86400
  return { from: new Date(from!).toISOString(), to: end.toISOString(), bucketSeconds }
}
