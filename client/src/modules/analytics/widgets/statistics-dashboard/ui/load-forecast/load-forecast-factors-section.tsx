import { loadForecastFactors } from '../../model/statistics-data'
import { LoadForecastFactorCard } from './load-forecast-factor-card'

export function LoadForecastFactorsSection() {
  const now = new Date()
  const month = now.getMonth()
  const hour = now.getHours()
  const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'long' }).format(now)
  const season = month === 11 || month <= 1 ? 'Зима' : month <= 4 ? 'Весна' : month <= 7 ? 'Лето' : 'Осень'
  const daytime = hour < 6 ? 'Ночь' : hour < 12 ? 'Утро' : hour < 18 ? 'День' : 'Вечер'
  const factors = loadForecastFactors.map((factor) => {
    if (factor.id === 'weekday') return { ...factor, value: weekday.charAt(0).toUpperCase() + weekday.slice(1) }
    if (factor.id === 'daytime') return { ...factor, description: 'Текущий период суток', value: daytime }
    if (factor.id === 'season') return { ...factor, description: 'Календарный сезон на дату прогноза', value: season }
    if (['holiday', 'preholiday', 'vacation', 'events'].includes(factor.id)) {
      return { ...factor, description: 'Внешний календарь не подключён; фактор не применён', value: 'Нет данных' }
    }
    return factor
  })

  return (
    <section className="load-forecast-factors motion-section">
      <h2>Календарные и социальные факторы</h2>
      <div className="load-forecast-factors__grid">
        {factors.map((factor) => (
          <LoadForecastFactorCard factor={factor} key={factor.id} />
        ))}
      </div>
    </section>
  )
}
