import { useEffect, useReducer } from 'react'

// Re-measure labels once the actual SVG font replaces the browser fallback.
export function useSchemeFonts() {
  const [revision, refresh] = useReducer((value: number) => value + 1, 0)
  useEffect(() => {
    let active = true
    const done = () => { if (active) refresh() }
    void document.fonts.ready.then(done)
    document.fonts.addEventListener('loadingdone', done)
    return () => { active = false; document.fonts.removeEventListener('loadingdone', done) }
  }, [])
  return revision
}
