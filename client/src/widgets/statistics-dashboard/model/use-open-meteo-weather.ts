import { useEffect, useState } from 'react'
import { fallbackWeather, fetchBrestWeather, type WeatherSnapshot } from '../api/open-meteo'

export function useOpenMeteoWeather() {
  const [weather, setWeather] = useState<WeatherSnapshot>(fallbackWeather)

  useEffect(() => {
    const controller = new AbortController()

    fetchBrestWeather(controller.signal)
      .then(setWeather)
      .catch(() => setWeather(fallbackWeather))

    return () => controller.abort()
  }, [])

  return weather
}
