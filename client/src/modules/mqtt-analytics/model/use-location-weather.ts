import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../../../shared/api/http'

export type LocationWeather = {
  latitude: number; longitude: number;
  temperature: number; apparentTemperature: number; humidity: number; windSpeed: number; pressure: number;
  precipitation: number; thunderstorm: boolean; description: string; location: string; time: string;
  fetchedAt: string; timezone: string;
  hourly: Array<{ time: string; temperature: number }>;
  days: Array<{ time: string; label: string; temperature: number; temperatureMin: number; precipitation: number; windSpeed: number; description: string }>;
}
export function useLocationWeather() {
  const [weather, setWeather] = useState<LocationWeather | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(true)
  const request = useRef<AbortController | null>(null)
  const refresh = useCallback(() => {
    if (!navigator.geolocation) { setError('Геолокация недоступна в этом браузере.'); return }
    request.current?.abort()
    const controller = new AbortController(); request.current = controller
    setLoading(true); setError('')
    navigator.geolocation.getCurrentPosition(position => {
      if (!active.current || controller.signal.aborted) return
      // Approximate coordinates are enough for a weather forecast. Never persist them.
      const query = new URLSearchParams({ latitude: position.coords.latitude.toFixed(2), longitude: position.coords.longitude.toFixed(2) })
      void apiFetch<LocationWeather>(`/mqtt/analytics/weather?${query}`, { signal: controller.signal })
        .then(data => { if (active.current && !controller.signal.aborted) setWeather(data) })
        .catch(cause => { if (active.current && !controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Не удалось загрузить погоду') })
        .finally(() => { if (active.current && !controller.signal.aborted) setLoading(false) })
    }, cause => {
      if (!active.current || controller.signal.aborted) return
      setLoading(false)
      setError(cause.code === 1 ? 'Разрешите доступ к геолокации в настройках браузера, чтобы получить местную погоду.' : 'Не удалось определить местоположение. Попробуйте ещё раз.')
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 })
  }, [])
  useEffect(() => {
    active.current = true
    // Automatically refresh only when the user already granted browser permission.
    void navigator.permissions?.query({ name: 'geolocation' }).then(permission => {
      if (active.current && permission.state === 'granted') refresh()
    }).catch(() => undefined)
    return () => { active.current = false; request.current?.abort() }
  }, [refresh])
  return { weather, loading, error, refresh }
}
