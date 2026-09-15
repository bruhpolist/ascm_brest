import type { LucideIcon } from 'lucide-react'
import { CloudLightning, CloudRain, Droplets, ThermometerSun, Wind } from 'lucide-react'
import type { WeatherSnapshot } from '../../api/open-meteo'

type WeatherFactorTone = 'green' | 'orange' | 'red' | 'yellow'

type WeatherFactor = {
  badge: string
  description: string
  icon: LucideIcon
  id: string
  title: string
  tone: WeatherFactorTone
  value: string
}

type WeatherFactorAnalysisProps = {
  weather: WeatherSnapshot
}

function getFactorTone(risk: number): WeatherFactorTone {
  if (risk >= 75) return 'red'
  if (risk >= 45) return 'orange'
  if (risk >= 20) return 'yellow'
  return 'green'
}

function getRiskBadge(tone: WeatherFactorTone) {
  if (tone === 'red') return 'Высокий риск'
  if (tone === 'orange') return 'Средний риск'
  if (tone === 'yellow') return 'Низкий риск'
  return 'Нет влияния'
}

function getWeatherFactors(weather: WeatherSnapshot): WeatherFactor[] {
  const temperatureRisk = weather.temperature >= 28 ? 80 : weather.temperature >= 24 ? 50 : 12
  const humidityRisk = weather.apparentTemperature - weather.temperature >= 4 ? 48 : 18
  const windRisk = weather.windSpeed >= 10 ? 70 : weather.windSpeed >= 6 ? 28 : 16
  const rainRisk = weather.precipitation >= 5 ? 72 : weather.precipitation > 0 ? 32 : 0
  const stormRisk = weather.thunderstorm ? 85 : 0

  const factors = [
    {
      description: `+${Math.max(0, Math.round((weather.temperature - 18) * 1.5))}% нагрузка (кондиционеры)`,
      icon: ThermometerSun,
      id: 'temperature',
      risk: temperatureRisk,
      title: 'Температура',
      value: `+${weather.temperature}°C`,
    },
    {
      description: `Индекс жары +${Math.max(0, weather.apparentTemperature - weather.temperature)}°C`,
      icon: Droplets,
      id: 'humidity',
      risk: humidityRisk,
      title: 'Влажность',
      value: `${weather.humidity}%`,
    },
    {
      description: weather.windSpeed >= 6 ? 'Усиленное охлаждение проводов и колебания' : 'Охлаждение проводов',
      icon: Wind,
      id: 'wind',
      risk: windRisk,
      title: 'Ветер',
      value: `${weather.windSpeed} м/с`,
    },
    {
      description: weather.precipitation > 0 ? 'Возможна повышенная влажность изоляции' : 'Нормальные условия',
      icon: CloudRain,
      id: 'precipitation',
      risk: rainRisk,
      title: 'Осадки',
      value: weather.precipitation > 0 ? `${weather.precipitation} мм` : 'Нет',
    },
    {
      description: weather.thunderstorm ? 'Повышенный риск аварий' : 'Низкий риск аварий',
      icon: CloudLightning,
      id: 'storm',
      risk: stormRisk,
      title: 'Гроза',
      value: weather.thunderstorm ? 'Ожидается' : 'Не ожидается',
    },
  ]

  return factors.map((factor) => {
    const tone = getFactorTone(factor.risk)

    return {
      ...factor,
      badge: getRiskBadge(tone),
      tone,
    }
  })
}

function WeatherFactorRow({ factor }: { factor: WeatherFactor }) {
  const Icon = factor.icon

  return (
    <article className="weather-factor-row">
      <div className="weather-factor-row__main">
        <span className={`weather-factor-row__icon weather-factor-row__icon--${factor.tone}`}>
          <Icon aria-hidden="true" size={22} strokeWidth={2} />
        </span>
        <div>
          <h3>
            {factor.title}
            <span>{factor.value}</span>
          </h3>
          <p>{factor.description}</p>
        </div>
      </div>
      <span className={`weather-factor-row__badge weather-factor-row__badge--${factor.tone}`}>{factor.badge}</span>
    </article>
  )
}

export function WeatherFactorAnalysis({ weather }: WeatherFactorAnalysisProps) {
  return (
    <section className="weather-factor-analysis">
      <h2>Анализ влияния погодных факторов</h2>
      <div className="weather-factor-analysis__list">
        {getWeatherFactors(weather).map((factor) => (
          <WeatherFactorRow factor={factor} key={factor.id} />
        ))}
      </div>
    </section>
  )
}
