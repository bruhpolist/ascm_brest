import type { MqttMessage } from '../api/mqtt'

type Payload = Record<string, unknown>
export function asObject(value: unknown): Payload {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Payload : {}
}
function text(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}
export function messageView(message: MqttMessage) {
  const payload = { ...asObject(message.parsedPayload), ...asObject(message.telemetryPayload) }
  const receiver = asObject(Array.isArray(payload.rxInfo) ? payload.rxInfo[0] : null)
  const transmitter = asObject(payload.txInfo)
  return {
    name: text(payload.deviceName) || text(payload.deviceId) || text(payload.devEUI) || 'Источник без имени',
    deviceId: text(payload.devEUI) || text(payload.deviceId),
    gateway: text(receiver.name) || text(receiver.mac),
    rssi: typeof receiver.rssi === 'number' ? receiver.rssi : null,
    snr: typeof receiver.loRaSNR === 'number' ? receiver.loRaSNR : null,
    frequency: typeof transmitter.frequency === 'number' ? transmitter.frequency / 1000000 : null,
    senderTime: text(payload.time),
    application: text(payload.applicationName),
    frame: text(payload.fCnt),
    port: text(payload.fPort),
  }
}
export function displayReceivedTime(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleString('ru-RU')
}

const fieldLabels: Record<string, string> = {
  temperature: 'Температура, °C', humidity: 'Влажность, %', pressure: 'Давление, кПа',
  water: 'Объём воды, м³', distance: 'Расстояние (единица источника)', voltage: 'Напряжение (единица источника)',
  active_power: 'Активная мощность', power_consumption: 'Потребление энергии', power_factor: 'Коэффициент мощности',
  pulse_conv: 'Преобразованные импульсы', position: 'Положение датчика', radar_signal_rssi: 'Сигнал радара', socket_status: 'Состояние розетки',
  level_mm: 'Уровень воды, мм', distance_mm: 'Расстояние до воды, мм', battery: 'Батарея, %',
  device: 'Модель устройства', co2: 'CO₂, ppm', tvoc: 'TVOC', hcho: 'HCHO',
  pm25: 'PM2.5, мкг/м³', pm2_5: 'PM2.5, мкг/м³', pm10: 'PM10, мкг/м³', pm1_0: 'PM1.0, мкг/м³',
  alarm: 'Сигнал тревоги', buzzer: 'Звуковой сигнал', tamper: 'Датчик вскрытия',
  pir: 'Движение', vaping_index: 'Индекс испарений', light_level: 'Уровень освещённости',
  applicationID: 'ID приложения', applicationName: 'Приложение', deviceName: 'Название устройства',
  devEUI: 'Идентификатор устройства (DevEUI)', deviceId: 'ID устройства', data: 'Данные прибора (Base64)',
  fCnt: 'Номер сообщения', fPort: 'Порт LoRa', time: 'Время отправителя (как передано)',
  rxInfo: 'Приёмные шлюзы', txInfo: 'Параметры передачи', rssi: 'Уровень сигнала RSSI, dBm',
  loRaSNR: 'Отношение сигнал/шум, dB', name: 'Название', mac: 'MAC-адрес',
  frequency: 'Частота, Гц', latitude: 'Широта', longitude: 'Долгота', altitude: 'Высота',
  adr: 'Адаптивная скорость передачи', codeRate: 'Кодирование', dataRate: 'Режим передачи',
  modulation: 'Модуляция', bandwidth: 'Полоса', spreadFactor: 'Фактор расширения',
}
export function payloadFields(value: unknown, prefix = ''): Array<{ label: string; value: string }> {
  if (Array.isArray(value)) return value.flatMap((item, index) => payloadFields(item, `${prefix} ${index + 1}`))
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => payloadFields(item, [prefix, fieldLabels[key] ?? key].filter(Boolean).join(' / ')))
  }
  return [{ label: prefix || 'Значение', value: value === null ? 'Нет значения' : typeof value === 'boolean' ? value ? 'Да' : 'Нет' : String(value) }]
}
