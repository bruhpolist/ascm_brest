import type { HistoryPeriod } from '../api/mqtt'
export type TimeRange = { from: number; to: number }
export type RangeSelection = { preset: HistoryPeriod; range?: TimeRange }
export const chartPresets = [
  { key: '15m', label: '15 мин', seconds: 900 }, { key: 'hour', label: '1 час', seconds: 3600 },
  { key: '6h', label: '6 часов', seconds: 21600 }, { key: 'day', label: 'День', seconds: 86400 },
  { key: 'week', label: 'Неделя', seconds: 604800 }, { key: 'month', label: 'Месяц', seconds: 2592000 },
] as const
export const maxRangeMs = 366 * 86400000

export function moveRange(range: TimeRange, direction: -1 | 1, now = Date.now()): TimeRange {
  const duration = range.to - range.from
  const to = Math.min(now, range.to + direction * duration)
  return { from: to - duration, to }
}
export function zoomRange(range: TimeRange, factor: number, now = Date.now()): TimeRange {
  const duration = Math.min(maxRangeMs, Math.max(1000, (range.to - range.from) * factor))
  const to = Math.min(now, (range.from + range.to) / 2 + duration / 2)
  return { from: to - duration, to }
}
export function localDateTime(time: number) {
  const date = new Date(time)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
export function validateRange(from: string, to: string, now = Date.now()) {
  const range = { from: new Date(from).getTime(), to: new Date(to).getTime() }
  if (!Number.isFinite(range.from) || !Number.isFinite(range.to)) return { error: 'Укажите дату и время начала и конца.' }
  if (range.to - range.from < 1000) return { error: 'Конец должен быть позже начала минимум на 1 секунду.' }
  if (range.to > now) return { error: 'Конец периода не может быть в будущем.' }
  if (range.to - range.from > maxRangeMs) return { error: 'Максимальный период — 366 дней.' }
  return { range }
}
