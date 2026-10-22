import { useEffect, useState } from 'react'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { shouldRefreshMqttResource } from './realtime-resource'

export function useMqttResource<T>(path: string, refreshVersion: number, live = true, keepPreviousData = false) {
  const [state, setState] = useState<{ path: string; data: T | null; error: string | null; updatedAt: string | null }>({ path, data: null, error: null, updatedAt: null })
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = false
    let dirty = false
    let retryDelay = 5000
    // Пакет близких событий объединяется; событие во время запроса не теряется.
    function schedule() {
      if (controller.signal.aborted) return
      dirty = true
      if (running) return
      clearTimeout(timer)
      timer = setTimeout(() => { void refresh() }, 100)
    }
    async function refresh() {
      if (controller.signal.aborted) return
      running = true
      dirty = false
      let failed = false
      try {
        const data = await apiFetch<T>(path, { signal: controller.signal })
        if (!controller.signal.aborted) setState({ path, data, error: null, updatedAt: new Date().toISOString() })
        retryDelay = 5000
      } catch (cause) {
        failed = true
        if (!controller.signal.aborted) setState((previous) => ({ path, data: previous.path === path ? previous.data : null,
          updatedAt: previous.path === path ? previous.updatedAt : null,
          error: cause instanceof Error ? cause.message : 'Не удалось загрузить данные' }))
      } finally {
        running = false
        if (!controller.signal.aborted) {
          if (dirty) schedule()
          else if (failed && live) {
            timer = setTimeout(() => { void refresh() }, retryDelay)
            retryDelay = Math.min(30000, retryDelay * 2)
          }
        }
      }
    }
    const unsubscribe = live ? connectRealtime((event) => {
      if (shouldRefreshMqttResource(path, event)) schedule()
    }) : undefined
    if (live) window.addEventListener('focus', schedule)
    void refresh()
    return () => { controller.abort(); clearTimeout(timer); unsubscribe?.(); window.removeEventListener('focus', schedule) }
  }, [path, refreshVersion, live])
  const isLoading = state.path !== path || (!state.data && !state.error)
  return { ...(state.path === path || keepPreviousData ? state : { path, data: null, error: null, updatedAt: null }), isLoading }
}
