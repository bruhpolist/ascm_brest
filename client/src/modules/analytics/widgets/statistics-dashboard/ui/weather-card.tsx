import { Cloud, Droplets, RadioTower, Wind } from 'lucide-react'
import { CountUpNumber } from '../../../../../shared/ui/count-up-number'
import { useOpenMeteoWeather } from '../model/use-open-meteo-weather'

export function WeatherCard() {
  const { weather, error, isLoading } = useOpenMeteoWeather()
  const hasTemperature = !error && !isLoading && Number.isFinite(weather.temperature)

  return (
    <aside className="statistics-weather-card">
      <header>
        <h2>Погода сейчас</h2>
        <Cloud aria-hidden="true" size={20} strokeWidth={2} />
      </header>

      <div className="statistics-weather-card__temperature">
        <strong>
          {hasTemperature ? <>{weather.temperature > 0 ? '+' : ''}<CountUpNumber value={weather.temperature} decimals={1} />°</> : '—'}
        </strong>
        <span>C</span>
        <p>{error || (isLoading ? 'Обновление погоды…' : weather.description)}</p>
      </div>

      <dl className="statistics-weather-card__details">
        <div>
          <dt>
            <Droplets aria-hidden="true" size={16} strokeWidth={2} />
            Влажность
          </dt>
          <dd>{!error && !isLoading && Number.isFinite(weather.humidity) ? `${weather.humidity}%` : '—'}</dd>
        </div>
        <div>
          <dt>
            <Wind aria-hidden="true" size={16} strokeWidth={2} />
            Ветер
          </dt>
          <dd>{!error && !isLoading && Number.isFinite(weather.windSpeed) ? `${weather.windSpeed} м/с` : '—'}</dd>
        </div>
        <div>
          <dt>
            <RadioTower aria-hidden="true" size={16} strokeWidth={2} />
            Гроза
          </dt>
          <dd>{error || isLoading ? '—' : weather.thunderstorm ? 'Да' : 'Нет'}</dd>
        </div>
      </dl>
    </aside>
  )
}
