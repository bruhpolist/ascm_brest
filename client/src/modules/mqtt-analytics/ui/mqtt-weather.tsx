import { CloudSun, Droplets, MapPin, RefreshCw, Wind } from 'lucide-react'
import { Line } from 'react-chartjs-2'
import { WeatherCurrentCard } from '../../analytics/widgets/statistics-dashboard/ui/weather/weather-current-card'
import type { useLocationWeather } from '../model/use-location-weather'

type WeatherState = ReturnType<typeof useLocationWeather>
const degrees = (value: number) => `${value > 0 ? '+' : ''}${value.toLocaleString('ru-RU')}°`
export function MqttWeather({ state, compact = false }: { state: WeatherState; compact?: boolean }) {
  const { weather, loading, error, refresh } = state
  return <section className={compact ? 'mqtt-weather-brief' : 'mqtt-weather-tab'} aria-label="Метеоданные по геолокации" aria-busy={loading}>
    <div className="mqtt-analysis-heading"><div><h2><CloudSun size={20} />{compact ? 'Погода рядом с вами' : 'Метеоданные'}</h2>
      <p>{weather ? `${weather.location} · данные на ${new Date(weather.time).toLocaleString('ru-RU')}` : 'Местная погода по геолокации браузера'}</p></div>
      <button className="statistics-button statistics-button--secondary" type="button" disabled={loading} onClick={refresh}>
        {weather ? <RefreshCw size={16} /> : <MapPin size={16} />}{loading ? 'Получаем погоду…' : weather ? 'Обновить погоду' : 'Определить местоположение'}</button>
    </div>
    {error && <p className="statistics-ai-error" role="alert">{error}{weather ? ' Ниже показаны предыдущие данные с указанным временем.' : ''}</p>}
    {!weather && <p className="mqtt-analysis-note">Разрешите геолокацию, чтобы показать текущую температуру и прогноз. При запросе погоды приблизительные координаты передаются в Open-Meteo.</p>}
    {weather && (compact ? <div className="mqtt-weather-brief__value"><strong>{degrees(weather.temperature)}C</strong><span>{weather.description} · ощущается {degrees(weather.apparentTemperature)}C</span></div> : <>
      <div className="mqtt-weather-current">
        <WeatherCurrentCard weather={{ ...weather, hourlyForecast: [], week: [] }} lastUpdatedAt={weather.fetchedAt} />
        <section className="mqtt-analysis-panel mqtt-weather-context"><h2>Погода и телеметрия</h2>
          <p>Погода относится к местоположению вашего браузера. Датчики MQTT могут находиться в другом месте или внутри помещения.</p>
          <p>Текущая температура: <strong>{degrees(weather.temperature)}C</strong>. Осадки: {weather.precipitation} мм.</p>
          {weather.thunderstorm && <p className="mqtt-analysis-warning mqtt-analysis-warning--warning">В метеоданных указана гроза. Проверьте условия на месте установки оборудования.</p>}
          <p className="mqtt-analysis-note">Метеоданные служат внешним контекстом. Сравнение с датчиком само по себе не доказывает неисправность или влияние погоды.</p>
          <p className="mqtt-analysis-note">Запрошено: {new Date(weather.fetchedAt).toLocaleString('ru-RU')}. Часовой пояс прогноза: {weather.timezone}.</p>
        </section>
      </div>
      <section className="weather-load-chart"><h2>Прогноз температуры на 24 часа</h2><div className="weather-load-chart__canvas">
        <Line data={{ datasets: [{ label: 'Температура воздуха, °C', data: weather.hourly.map(point => ({ x: Date.parse(point.time), y: point.temperature })), borderColor: '#3b82f6', backgroundColor: '#dbeafe', fill: true, pointRadius: 2, borderWidth: 2 }] }}
          options={{ responsive: true, maintainAspectRatio: false, parsing: false, scales: { x: { type: 'linear', ticks: { maxTicksLimit: 6, callback: value => new Date(Number(value)).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: weather.timezone }) } }, y: { title: { display: true, text: '°C' } } }, plugins: { legend: { display: false }, tooltip: { callbacks: { title: items => items[0]?.parsed.x != null ? new Date(items[0].parsed.x).toLocaleString('ru-RU', { timeZone: weather.timezone }) : '' } } } }} />
      </div></section>
      <section className="weather-week-forecast"><h2>Прогноз на 7 дней</h2><div className="weather-week-forecast__grid">{weather.days.map(day => <article className="weather-day-card" key={day.time}>
        <p>{day.label}</p><CloudSun size={30} /><strong>{degrees(day.temperature)}</strong><span>Ночью {degrees(day.temperatureMin)}</span><span>{day.description}</span>
        <span><Droplets size={12} />{day.precipitation} мм</span><span><Wind size={12} />{day.windSpeed} м/с</span>
      </article>)}</div></section>
    </>)}
    <p className="mqtt-analysis-note">Источник: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>. Погодная модель и прогноз, а не показания MQTT. Обновление по запросу, кеш до 10 минут.</p>
  </section>
}
