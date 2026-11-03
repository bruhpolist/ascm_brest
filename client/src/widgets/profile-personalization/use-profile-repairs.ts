import { useCallback, useEffect, useState } from 'react'
import type { RepairTask } from '../../modules/analytics'
import { apiFetch, connectRealtime } from '../../shared/api/http'

export function useProfileRepairs() {
  const [items, setItems] = useState<RepairTask[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    try {
      setItems(await apiFetch<RepairTask[]>('/profile/repairs'))
      setError('')
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Не удалось загрузить назначенные ремонты',
      )
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])
  useEffect(
    () =>
      connectRealtime((e) => {
        if (e.type === 'repairs:changed') void load()
      }),
    [load],
  )
  return { items, setItems, loading, error, load }
}

export function repairDateTime(date: string, time = '00:00') {
  const [day, month, year] = date.split('.')
  return new Date(
    `${year}-${month}-${day}T${time.split('-')[0]}:00+03:00`,
  ).getTime()
}
