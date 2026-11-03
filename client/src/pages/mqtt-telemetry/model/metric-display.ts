export function displayMetricUnit(key: string, unit: string): string {
  return key === 'pressure' ? 'бар' : unit
}

export function displayMetricNumber(key: string, value: number): number {
  return key === 'pressure' ? value / 100 : value
}

export function displayMetricValue(key: string, value: number | string): number | string {
  return typeof value === 'number' ? displayMetricNumber(key, value) : value
}
