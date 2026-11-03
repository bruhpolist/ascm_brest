import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../../../shared/api/http'

export function useProfileForm<T extends object>(endpoint: string, initial: T) {
  const [value, setValue] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{
    text: string
    error: boolean
  } | null>(null)
  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const data = await apiFetch<T>(endpoint)
      setValue(data)
      setSaved(data)
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Не удалось загрузить настройки',
      )
    } finally {
      setLoading(false)
    }
  }, [endpoint])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])
  const dirty = JSON.stringify(value) !== JSON.stringify(saved)
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function update(patch: Partial<T>) {
    setValue((current) => ({ ...current, ...patch }))
    setMessage(null)
  }
  async function save() {
    if (loading || loadError || saving || !dirty) return
    setSaving(true)
    setMessage(null)
    try {
      const data = await apiFetch<T>(endpoint, { method: 'PUT', json: value })
      setValue(data)
      setSaved(data)
      setMessage({ text: 'Изменения сохранены', error: false })
    } catch (error) {
      setMessage({
        text:
          error instanceof Error
            ? error.message
            : 'Не удалось сохранить настройки. Попробуйте ещё раз.',
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }
  return {
    value,
    saved,
    update,
    dirty,
    loading,
    loadError,
    saving,
    message,
    load,
    save,
    reset: () => {
      setValue(saved)
      setMessage(null)
    },
  }
}
