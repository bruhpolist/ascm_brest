import { useEffect, useState } from 'react'

type UseCountUpOptions = {
  duration?: number
  decimals?: number
}

export function useCountUp(target: number, { duration = 900, decimals = 0 }: UseCountUpOptions = {}) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    let frameId = 0
    const startedAt = performance.now()

    function tick(now: number) {
      const progress = Math.min((now - startedAt) / duration, 1)
      const easedProgress = 1 - (1 - progress) ** 3
      setValue(Number((target * easedProgress).toFixed(decimals)))

      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [decimals, duration, target])

  return value
}
