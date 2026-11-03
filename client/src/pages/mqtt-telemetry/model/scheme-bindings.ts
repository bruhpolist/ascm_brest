import type { DeviceField, DeviceState } from '../api/mqtt'
import { displayMetricNumber } from './metric-display'

// Units come from API metric definitions and confirmed device profiles.
export const schemeSignals = [
  { key: 'pressure', label: 'Давление' },
  { key: 'water', label: 'Объём воды' },
  { key: 'socket_status', label: 'Питание насоса' },
  { key: 'temperature', label: 'Температура' },
  { key: 'humidity', label: 'Влажность' },
  { key: 'distance', label: 'Расстояние до воды' },
] as const
export type SchemeSignal = typeof schemeSignals[number]['key']
export type SchemeBindings = Partial<Record<SchemeSignal, string>>
export type BoundSignal = { device: DeviceState; field: DeviceField }
export const schemeBindingsStorageKey = 'ascm.mqtt.hydraulic.bindings.v1'

// Physical association confirmed for this hydraulic stand. Never substitute a missing device.
export const defaultSchemeBindings: SchemeBindings = {
  pressure: 'lora/24e124126f474304',
  water: 'lora/24e124136056531c',
  socket_status: 'lora/24e124148056f4ef',
  temperature: 'lora/24e124136056531c',
  humidity: 'lora/24e124136056531c',
  distance: 'lora/24e124626f457204',
}

export function readSchemeBindings(): SchemeBindings {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(schemeBindingsStorageKey) ?? '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...defaultSchemeBindings }
    return { ...defaultSchemeBindings, ...Object.fromEntries(schemeSignals.flatMap(({ key }) => {
      const topic = (value as Record<string, unknown>)[key]
      return typeof topic === 'string' ? [[key, topic]] : []
    })) }
  } catch { return { ...defaultSchemeBindings } }
}

export function resolveSchemeSignal(devices: DeviceState[], key: SchemeSignal, topic?: string): BoundSignal | undefined {
  const candidates = devices.flatMap((device) => {
    const field = device.fields.find((entry) => entry.key === key)
    return field ? [{ device, field }] : []
  })
  // Automatic selection is safe only when there is exactly one source of this metric.
  if (topic === undefined || topic === 'auto') return candidates.length === 1 ? candidates[0] : undefined
  return candidates.find((entry) => entry.device.topic === topic)
}

export function formatSchemeValue(signal?: BoundSignal): string {
  if (!signal) return '—'
  if (signal.field.key === 'socket_status') {
    if (signal.field.value === 'Включена') return 'Включено'
    if (signal.field.value === 'Выключена') return 'Выключено'
  }
  return typeof signal.field.value === 'number'
    ? displayMetricNumber(signal.field.key, signal.field.value).toLocaleString('ru-RU', { maximumFractionDigits: 3 })
    : signal.field.value
}

export function formatSchemeUnit(signal?: BoundSignal): string {
  if (!signal) return ''
  return signal.field.key === 'pressure' ? 'бар' : signal.field.unit
}
