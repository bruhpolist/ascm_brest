import type { LucideIcon } from 'lucide-react'
import { CloudLightning, ThermometerSun, TrendingUp } from 'lucide-react'
import type { WeatherSnapshot } from '../../api/open-meteo'
import type { AiStatisticsAnalysis } from '../../model/statistics-data'

type WeatherImpactTone = 'blue' | 'green' | 'orange'

type WeatherImpactItem = {
  description: string
  id: string
  icon: LucideIcon
  title: string
  tone: WeatherImpactTone
}

type WeatherSystemImpactProps = {
  analysis?: AiStatisticsAnalysis | null
  weather: WeatherSnapshot
}

function getWeatherImpactItems(weather: WeatherSnapshot, analysis?: AiStatisticsAnalysis | null): WeatherImpactItem[] {
  const loadIncrease = Math.max(0, Math.round((weather.temperature - 18) * 1.5))
  const heatIndexDiff = weather.apparentTemperature - weather.temperature
  const analyzedTrend = analysis?.summary?.loadTrendPercent

  return [
    {
      description: typeof analyzedTrend === 'number'
        ? `ИИ-анализ отчётов: тренд нагрузки ${analyzedTrend >= 0 ? '+' : ''}${analyzedTrend}%. Погодная оценка: ~${loadIncrease}%.`
        : `Погодная оценка влияния при +${weather.temperature}°C: ~${loadIncrease}%`,
      id: 'load',
      icon: TrendingUp,
      title: weather.temperature >= 25 ? 'Высокая нагрузка' : 'Нормальная нагрузка',
      tone: weather.temperature >= 25 ? 'orange' : 'green',
    },
    {
      description: `+${weather.apparentTemperature}°C (температура + влажность). Ожидается пиковое потребление в вечерние часы`,
      id: 'heat-index',
      icon: ThermometerSun,
      title: heatIndexDiff >= 3 ? 'Индекс жары' : 'Тепловой режим',
      tone: heatIndexDiff >= 3 ? 'blue' : 'green',
    },
    {
      description: weather.thunderstorm
        ? 'Ожидается. Повышенный риск аварий из-за погодных условий'
        : 'Не ожидается. Низкий риск аварий из-за погодных условий',
      id: 'storm',
      icon: CloudLightning,
      title: 'Грозовая активность',
      tone: weather.thunderstorm ? 'orange' : 'green',
    },
  ]
}

function WeatherImpactCard({ item }: { item: WeatherImpactItem }) {
  const Icon = item.icon

  return (
    <article className={`weather-impact-card weather-impact-card--${item.tone}`}>
      <h3>
        <Icon aria-hidden="true" size={20} strokeWidth={2} />
        {item.title}
      </h3>
      <p>{item.description}</p>
    </article>
  )
}

export function WeatherSystemImpact({ analysis, weather }: WeatherSystemImpactProps) {
  return (
    <section className="weather-system-impact" aria-label="Влияние на систему">
      <h2>Влияние на систему</h2>
      <div className="weather-system-impact__list">
        {getWeatherImpactItems(weather, analysis).map((item) => (
          <WeatherImpactCard item={item} key={item.id} />
        ))}
      </div>
    </section>
  )
}
