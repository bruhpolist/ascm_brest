import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

type Camera = { zoom: number; x: number; y: number }
const initialCamera: Camera = { zoom: 1, x: 0, y: 0 }
export function useSchemeCamera(viewportRef: RefObject<HTMLDivElement | null>, wheelEnabled: boolean) {
  const [view, setView] = useState(initialCamera)
  const current = useRef(initialCamera)
  const target = useRef(initialCamera)
  const frame = useRef(0)
  const commit = useCallback((value: Camera) => { current.current = value; setView(value) }, [])
  const stop = useCallback(() => { cancelAnimationFrame(frame.current); frame.current = 0 }, [])
  const move = useCallback((value: Camera, smooth: boolean) => {
    target.current = value
    if (!smooth || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { stop(); commit(value); return }
    if (frame.current) return
    let previous = performance.now()
    const tick = (now: number) => {
      const weight = 1 - Math.exp(-Math.min(now - previous, 48) / 55)
      previous = now
      const from = current.current, to = target.current
      const next = { zoom: from.zoom + (to.zoom - from.zoom) * weight, x: from.x + (to.x - from.x) * weight, y: from.y + (to.y - from.y) * weight }
      if (Math.abs(next.zoom - to.zoom) < .0001 && Math.hypot(next.x - to.x, next.y - to.y) < .1) { frame.current = 0; commit(to); return }
      commit(next); frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }, [commit, stop])
  const zoomBy = useCallback((factor: number, anchor = { x: 0, y: 0 }) => {
    const previous = target.current
    const zoom = Math.min(8, Math.max(.3, previous.zoom * factor)), ratio = zoom / previous.zoom
    move({ zoom, x: anchor.x - (anchor.x - previous.x) * ratio, y: anchor.y - (anchor.y - previous.y) * ratio }, true)
  }, [move])
  const reset = useCallback(() => move(initialCamera, false), [move])
  const panTo = useCallback((x: number, y: number) => move({ zoom: current.current.zoom, x, y }, false), [move])
  useEffect(() => {
    const element = viewportRef.current
    if (!element || !wheelEnabled) return
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return
      event.preventDefault()
      const bounds = element.getBoundingClientRect()
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1)
      zoomBy(Math.exp(-Math.max(-100, Math.min(100, delta)) * .0025), { x: event.clientX - bounds.x - bounds.width / 2, y: event.clientY - bounds.y - bounds.height / 2 })
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [viewportRef, wheelEnabled, zoomBy])
  useEffect(() => stop, [stop])
  return { view, zoomBy, reset, panTo }
}
