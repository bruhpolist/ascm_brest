import { Cloud, CloudRain, Droplets, Sun, Wind } from 'lucide-react'
import type { WeatherDayForecast } from '../../api/open-meteo'

type WeatherWeekForecastProps = {
  days: WeatherDayForecast[]
}

function WeatherDayCard({ day }: { day: WeatherDayForecast }) {
  const Icon = day.precipitation > 0 ? CloudRain : day.description.includes('облач') ? Cloud : Sun

  return (
    <article className="weather-day-card">
      <p>{day.label}</p>
      <Icon aria-hidden="true" size={32} strokeWidth={2} />
      <strong>+{day.temperature}°</strong>
      <span>
        <Droplets aria-hidden="true" size={12} strokeWidth={2} />
        {day.humidity}%
      </span>
      <span>
        <Wind aria-hidden="true" size={12} strokeWidth={2} />
        {day.windSpeed} м/с
      </span>
      {day.precipitation > 0 ? <span className="weather-day-card__rain">Осадки {day.precipitation} мм</span> : null}
    </article>
  )
}

export function WeatherWeekForecast({ days }: WeatherWeekForecastProps) {
  return (
    <section className="weather-week-forecast">
      <h2>Прогноз на 7 дней</h2>
      <div className="weather-week-forecast__grid">
        {days.map((day) => (
          <WeatherDayCard day={day} key={`${day.label}-${day.temperature}-${day.windSpeed}`} />
        ))}
      </div>
    </section>
  )
}
