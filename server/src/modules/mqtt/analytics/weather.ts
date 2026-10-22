// Weather is contextual information for the browser location, not MQTT measurements.
export function parseCoordinates(input: Record<string, unknown>) {
  const coordinate = (value: unknown, limit: number) => {
    if (typeof value !== 'string' || !value.trim()) throw new Error('Укажите корректные координаты геолокации')
    const parsed = Number(value)
    if (!Number.isFinite(parsed) || Math.abs(parsed) > limit) throw new Error('Укажите корректные координаты геолокации')
    return Math.round(parsed * 100) / 100
  }
  return { latitude: coordinate(input.latitude, 90), longitude: coordinate(input.longitude, 180) }
}
export function weatherDescription(code: number) {
  if (code === 0) return 'Ясно'
  if (code <= 3) return 'Переменная облачность'
  if (code <= 48) return 'Туман'
  if (code <= 57) return 'Морось'
  if (code <= 67) return 'Дождь'
  if (code <= 77) return 'Снег'
  if (code <= 82) return 'Ливень'
  if (code <= 86) return 'Снегопад'
  return 'Гроза'
}
export type LocationWeather = {
  latitude: number; longitude: number;
  temperature: number; apparentTemperature: number; humidity: number; windSpeed: number; pressure: number;
  precipitation: number; thunderstorm: boolean; description: string; location: string; time: string;
  fetchedAt: string; timezone: string;
  hourly: Array<{ time: string; temperature: number }>;
  days: Array<{ time: string; label: string; temperature: number; temperatureMin: number; precipitation: number; windSpeed: number; description: string }>;
}
const cache = new Map<string, { expires: number; data: LocationWeather }>()
const pending = new Map<string, Promise<LocationWeather>>()
export async function getLocationWeather(coordinates: { latitude: number; longitude: number }): Promise<LocationWeather> {
  const key = `${coordinates.latitude},${coordinates.longitude}`
  const saved = cache.get(key)
  if (saved && saved.expires > Date.now()) return saved.data
  if (pending.has(key)) return pending.get(key)!
  const work = (async () => {
    const params = new URLSearchParams({ latitude: String(coordinates.latitude), longitude: String(coordinates.longitude),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,pressure_msl,precipitation,weather_code',
      hourly: 'temperature_2m', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max',
      forecast_days: '7', timezone: 'auto', timeformat: 'unixtime', wind_speed_unit: 'ms' })
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(10000) })
    if (!response.ok) throw new Error('Метеосервис временно недоступен. Попробуйте обновить погоду позже.')
    const raw = await response.json() as { timezone?: string; current?: Record<string, unknown>; hourly?: Record<string, unknown[]>; daily?: Record<string, unknown[]> }
    const number = (value: unknown): number => {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Метеосервис вернул неполные данные. Попробуйте позже.')
      return value
    }
    const iso = (value: unknown) => new Date(number(value) * 1000).toISOString()
    const current = raw.current ?? {}, hourly = raw.hourly ?? {}, daily = raw.daily ?? {}
    const time = iso(current.time), code = number(current.weather_code)
    const timezone = raw.timezone || 'UTC'
    const data: LocationWeather = {
      latitude: coordinates.latitude, longitude: coordinates.longitude,
      temperature: number(current.temperature_2m), apparentTemperature: number(current.apparent_temperature),
      humidity: number(current.relative_humidity_2m), windSpeed: number(current.wind_speed_10m),
      pressure: Math.round(number(current.pressure_msl) * 0.750062), precipitation: number(current.precipitation),
      thunderstorm: code >= 95, description: weatherDescription(code), time, fetchedAt: new Date().toISOString(), timezone,
      location: `Текущее местоположение · ${coordinates.latitude.toFixed(2)}°, ${coordinates.longitude.toFixed(2)}°`,
      hourly: (hourly.time ?? []).map((value, index) => ({ time: iso(value), temperature: number(hourly.temperature_2m?.[index]) }))
        .filter(point => point.time >= time).slice(0, 24),
      days: (daily.time ?? []).slice(0, 7).map((value, index) => ({ time: iso(value),
        label: new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: timezone }).format(new Date(iso(value))),
        temperature: number(daily.temperature_2m_max?.[index]), temperatureMin: number(daily.temperature_2m_min?.[index]),
        precipitation: number(daily.precipitation_sum?.[index]), windSpeed: number(daily.wind_speed_10m_max?.[index]),
        description: weatherDescription(number(daily.weather_code?.[index])),
      })),
    }
    if (!data.hourly.length || !data.days.length) throw new Error('Метеосервис вернул неполный прогноз. Попробуйте позже.')
    if (cache.size >= 100) cache.delete(cache.keys().next().value!)
    cache.set(key, { data, expires: Date.now() + 600000 })
    return data
  })()
  pending.set(key, work)
  try { return await work } finally { pending.delete(key) }
}
