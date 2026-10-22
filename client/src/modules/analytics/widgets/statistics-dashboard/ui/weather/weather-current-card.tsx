import { Droplets, Gauge, Sun, ThermometerSun, Wind } from 'lucide-react'
import { CountUpNumber } from '../../../../../../shared/ui/count-up-number'
import type { WeatherSnapshot } from '../../api/open-meteo'

type WeatherCurrentCardProps = {
  lastUpdatedAt: string
  weather: WeatherSnapshot
}

type WeatherMetricProps = {
  icon: typeof ThermometerSun
  label: string
  suffix?: string
  unit?: string
  value: number | string
}

function formatWeatherTime(value: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function WeatherMetric({ icon: Icon, label, suffix, unit, value }: WeatherMetricProps) {
  return (
    <article className="weather-current-card__metric">
      <span>
        <Icon aria-hidden="true" size={20} strokeWidth={2} />
        {label}
      </span>
      <strong>
        {typeof value === 'number' ? <CountUpNumber value={value} /> : value}
        {suffix}
      </strong>
      {unit ? <small>{unit}</small> : null}
    </article>
  )
}

export function WeatherCurrentCard({ lastUpdatedAt, weather }: WeatherCurrentCardProps) {
  return (
    <section className="weather-current-card" aria-label="Текущая погода">
      <header>
        <div>
          <h2>Текущая погода</h2>
          <p>
            {weather.location} • {formatWeatherTime(lastUpdatedAt)}
          </p>
        </div>
        <Sun aria-hidden="true" size={64} strokeWidth={2} />
      </header>

      <div className="weather-current-card__temperature">
        <strong>
          {weather.temperature > 0 ? '+' : ''}<CountUpNumber value={weather.temperature} />°
        </strong>
        <p>{weather.description}</p>
      </div>

      <div className="weather-current-card__metrics">
        <WeatherMetric icon={ThermometerSun} label="Ощущается" suffix="°C" value={weather.apparentTemperature} />
        <WeatherMetric icon={Droplets} label="Влажность" suffix="%" value={weather.humidity} />
        <WeatherMetric icon={Wind} label="Ветер" suffix=" м/с" value={weather.windSpeed} />
        <WeatherMetric icon={Gauge} label="Давление" unit="мм рт.ст." value={weather.pressure} />
      </div>
    </section>
  )
}
