import { apiFetch } from '../../../../../shared/api/http'

export type WeatherSnapshot = {
  apparentTemperature: number
  temperature: number
  humidity: number
  windSpeed: number
  pressure: number
  precipitation: number
  thunderstorm: boolean
  description: string
  hourlyForecast: WeatherForecastPoint[]
  location: string
  time: string
  week: WeatherDayForecast[]
}

export type WeatherForecastPoint = {
  description: string
  humidity: number
  label: string
  load: number
  precipitation: number
  temperature: number
  windSpeed: number
}

export type WeatherDayForecast = {
  description: string
  humidity: number
  label: string
  precipitation: number
  temperature: number
  temperatureMin: number
  thunderstorm: boolean
  windSpeed: number
}

export const fallbackWeather: WeatherSnapshot = {
  apparentTemperature: 32,
  temperature: 28,
  humidity: 62,
  hourlyForecast: [
    { description: 'Ясно, без осадков', humidity: 62, label: '15:00', load: 4100, precipitation: 0, temperature: 29, windSpeed: 4.2 },
    { description: 'Ясно, без осадков', humidity: 60, label: '16:00', load: 4300, precipitation: 0, temperature: 30, windSpeed: 4 },
    { description: 'Ясно, без осадков', humidity: 58, label: '17:00', load: 4500, precipitation: 0, temperature: 30, windSpeed: 3.9 },
    { description: 'Переменная облачность', humidity: 61, label: '18:00', load: 4750, precipitation: 0, temperature: 29, windSpeed: 4.1 },
    { description: 'Переменная облачность', humidity: 65, label: '19:00', load: 4620, precipitation: 0, temperature: 28, windSpeed: 4.5 },
    { description: 'Облачно', humidity: 68, label: '20:00', load: 4400, precipitation: 0.2, temperature: 27, windSpeed: 4.8 },
    { description: 'Облачно', humidity: 70, label: '21:00', load: 4180, precipitation: 0.4, temperature: 26, windSpeed: 5.1 },
    { description: 'Облачно', humidity: 72, label: '22:00', load: 3980, precipitation: 0.4, temperature: 25, windSpeed: 5.2 },
  ],
  location: 'Брест',
  precipitation: 0,
  pressure: 762,
  windSpeed: 4.2,
  thunderstorm: false,
  description: 'Ясно, без осадков',
  time: new Date().toISOString(),
  week: [
    { description: 'Ясно, без осадков', humidity: 62, label: 'Чт 26', precipitation: 0, temperature: 28, temperatureMin: 19, thunderstorm: false, windSpeed: 4.2 },
    { description: 'Ясно, без осадков', humidity: 58, label: 'Пт 27', precipitation: 0, temperature: 30, temperatureMin: 20, thunderstorm: false, windSpeed: 3.8 },
    { description: 'Переменная облачность', humidity: 65, label: 'Сб 28', precipitation: 0, temperature: 29, temperatureMin: 21, thunderstorm: false, windSpeed: 5.1 },
    { description: 'Дождь', humidity: 72, label: 'Вс 29', precipitation: 3, temperature: 27, temperatureMin: 18, thunderstorm: false, windSpeed: 6.5 },
    { description: 'Дождь', humidity: 68, label: 'Пн 2', precipitation: 1, temperature: 26, temperatureMin: 17, thunderstorm: false, windSpeed: 5.8 },
    { description: 'Ясно, без осадков', humidity: 60, label: 'Вт 3', precipitation: 0, temperature: 28, temperatureMin: 18, thunderstorm: false, windSpeed: 4.5 },
    { description: 'Ясно, без осадков', humidity: 55, label: 'Ср 4', precipitation: 0, temperature: 29, temperatureMin: 19, thunderstorm: false, windSpeed: 3.9 },
  ],
}

export async function fetchBrestWeather(signal?: AbortSignal): Promise<WeatherSnapshot> {
  return apiFetch<WeatherSnapshot>('/weather/brest', { signal })
}
