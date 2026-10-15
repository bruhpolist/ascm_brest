import { useEffect, useState } from 'react'
import { apiFetch } from '../../../shared/api/http'

export function useMqttResource<T>(path: string, refreshVersion: number, poll = true, keepPreviousData = false) {
  const [state, setState] = useState<{ path: string; data: T | null; error: string | null; updatedAt: string | null }>({ path, data: null, error: null, updatedAt: null })
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    async function refresh() {
      try {
        const data = await apiFetch<T>(path, { signal: controller.signal })
        if (!controller.signal.aborted) setState({ path, data, error: null, updatedAt: new Date().toISOString() })
      } catch (cause) {
        if (!controller.signal.aborted) setState((previous) => ({ path, data: previous.path === path ? previous.data : null,
          updatedAt: previous.path === path ? previous.updatedAt : null,
          error: cause instanceof Error ? cause.message : 'Не удалось загрузить данные' }))
      } finally {
        if (poll && !controller.signal.aborted) timer = setTimeout(() => { void refresh() }, 5000)
      }
    }
    void refresh()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [path, refreshVersion, poll])
  const isLoading = state.path !== path || (!state.data && !state.error)
  return { ...(state.path === path || keepPreviousData ? state : { path, data: null, error: null, updatedAt: null }), isLoading }
}
