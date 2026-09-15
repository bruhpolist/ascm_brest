import { RotateCw } from 'lucide-react'
import { useState } from 'react'
import type { AiStatisticsAnalysis } from '../../model/statistics-data'
import { useOpenMeteoWeather } from '../../model/use-open-meteo-weather'
import { StatisticsPageHeader } from '../statistics-page-header'
import { WeatherCurrentCard } from './weather-current-card'
import { WeatherFactorAnalysis } from './weather-factor-analysis'
import { WeatherLoadChart } from './weather-load-chart'
import { WeatherSystemImpact } from './weather-system-impact'
import { WeatherWeekForecast } from './weather-week-forecast'

type WeatherTabProps = {
  analysis?: AiStatisticsAnalysis | null
}

export function WeatherTab({ analysis }: WeatherTabProps) {
  const [refreshToken, setRefreshToken] = useState(0)
  const { error, isLoading, lastUpdatedAt, weather } = useOpenMeteoWeather(refreshToken)

  return (
    <section className="weather-tab motion-section" aria-label="Метеоданные">
      <StatisticsPageHeader
        actions={(
          <button
            className="statistics-button statistics-button--primary"
            disabled={isLoading}
            onClick={() => setRefreshToken((currentToken) => currentToken + 1)}
            type="button"
          >
            <RotateCw aria-hidden="true" size={16} strokeWidth={2} />
            <span>{isLoading ? 'Обновляем...' : 'Обновить данные'}</span>
          </button>
        )}
        subtitle="Прогноз погоды и влияние на электросеть"
        title="Метеоданные"
      />

      {error ? <p className="weather-tab__error">{error}. Показываем резервные значения.</p> : null}

      <div className="weather-tab__top-row">
        <WeatherCurrentCard lastUpdatedAt={lastUpdatedAt} weather={weather} />
        <WeatherSystemImpact analysis={analysis} weather={weather} />
      </div>

      <WeatherLoadChart forecast={weather.hourlyForecast} loadSeries={analysis?.loadForecast?.periodSeries?.day} />
      <WeatherWeekForecast days={weather.week} />
      <WeatherFactorAnalysis weather={weather} />
    </section>
  )
}
