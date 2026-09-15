import { useEffect, useState } from 'react'
import { fallbackWeather, fetchBrestWeather, type WeatherSnapshot } from '../api/open-meteo'

export function useOpenMeteoWeather(refreshToken = 0) {
  const [weather, setWeather] = useState<WeatherSnapshot>(fallbackWeather)
  const [isLoading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdatedAt, setLastUpdatedAt] = useState(() => new Date().toISOString())

  useEffect(() => {
    const controller = new AbortController()
    let isActive = true
    const timeoutId = window.setTimeout(() => {
      setError('')
      setLoading(true)
      fetchBrestWeather(controller.signal)
        .then((weatherData) => {
          if (isActive) {
            setWeather(weatherData)
            setLastUpdatedAt(new Date().toISOString())
          }
        })
        .catch(() => {
          if (isActive) {
            setWeather(fallbackWeather)
            setError('Не удалось обновить метеоданные')
            setLastUpdatedAt(new Date().toISOString())
          }
        })
        .finally(() => {
          if (isActive) {
            setLoading(false)
          }
        })
    }, 0)

    return () => {
      isActive = false
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [refreshToken])

  return { error, isLoading, lastUpdatedAt, weather }
}
