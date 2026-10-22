export type MetricLimits = { min: number | null; max: number | null; critical: number | null; criticalDirection: 'above' | 'below' }
export type MetricSetting = MetricLimits & { topic: string; key: string }

export function exceedsCritical(value: unknown, limits?: MetricLimits) {
  return typeof value === 'number' && Number.isFinite(value) && limits?.critical != null
    && (limits.criticalDirection === 'below' ? value <= limits.critical : value >= limits.critical)
}

export function validateMetricSettings(input: unknown): MetricSetting[] {
  if (!Array.isArray(input) || input.length > 2000) throw new Error('Ожидается список настроек показателей')
  const keys = new Set<string>()
  return input.map((row) => {
    if (!row || typeof row.topic !== 'string' || !row.topic.startsWith('lora/') || row.topic.length > 65535
      || typeof row.key !== 'string' || !row.key || row.key.length > 200
      || !['above', 'below'].includes(row.criticalDirection)
      || !['min', 'max', 'critical'].every((key) => row[key] === null || (typeof row[key] === 'number' && Number.isFinite(row[key])))
      || (row.min !== null && row.max !== null && row.min >= row.max)) {
      throw new Error('Проверьте числа и диапазоны: минимум должен быть меньше максимума')
    }
    const id = `${row.topic}\0${row.key}`
    if (keys.has(id)) throw new Error('Настройки показателя повторяются')
    keys.add(id)
    return { topic: row.topic, key: row.key, min: row.min, max: row.max, critical: row.critical, criticalDirection: row.criticalDirection }
  })
}
