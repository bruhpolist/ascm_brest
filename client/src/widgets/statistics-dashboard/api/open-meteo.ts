export type WeatherSnapshot = {
  temperature: number
  humidity: number
  windSpeed: number
  thunderstorm: boolean
  description: string
}

type OpenMeteoResponse = {
  current?: {
    temperature_2m?: number
    relative_humidity_2m?: number
    wind_speed_10m?: number
    weather_code?: number
  }
}

export const fallbackWeather: WeatherSnapshot = {
  temperature: 28,
  humidity: 62,
  windSpeed: 4.2,
  thunderstorm: false,
  description: 'Ясно, без осадков',
}

function getWeatherDescription(code: number | undefined) {
  if (code == null) {
    return fallbackWeather.description
  }

  if (code === 0) return 'Ясно, без осадков'
  if ([1, 2, 3].includes(code)) return 'Переменная облачность'
  if ([45, 48].includes(code)) return 'Туман'
  if (code >= 51 && code <= 67) return 'Дождь'
  if (code >= 71 && code <= 86) return 'Снег'
  if (code >= 95) return 'Гроза'

  return 'Облачно'
}

export async function fetchBrestWeather(signal?: AbortSignal): Promise<WeatherSnapshot> {
  const params = new URLSearchParams({
    latitude: '52.0976',
    longitude: '23.7341',
    current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
    timezone: 'Europe/Minsk',
    forecast_days: '1',
  })

  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
    signal,
  })

  if (!response.ok) {
    throw new Error('Open-Meteo request failed')
  }

  const data = (await response.json()) as OpenMeteoResponse
  const current = data.current

  return {
    temperature: Math.round(current?.temperature_2m ?? fallbackWeather.temperature),
    humidity: Math.round(current?.relative_humidity_2m ?? fallbackWeather.humidity),
    windSpeed: Number((current?.wind_speed_10m ?? fallbackWeather.windSpeed).toFixed(1)),
    thunderstorm: (current?.weather_code ?? 0) >= 95,
    description: getWeatherDescription(current?.weather_code),
  }
}
