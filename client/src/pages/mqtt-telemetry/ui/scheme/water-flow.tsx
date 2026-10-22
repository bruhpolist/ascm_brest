import { useEffect, useRef } from 'react'

// Route, mask and arrow geometry preserved from mnemoscheme-developer/src/flow-config.json.
const routePath = 'M750 970 H324 Q300 970 300 946 V454 Q300 430 324 430 H1276 Q1300 430 1300 454 V946 Q1300 970 1276 970 H750 Z'
const waterPath = 'M1074 430 H324 Q300 430 300 454 V946 Q300 970 324 970 H1276 Q1300 970 1300 946 V454 Q1300 430 1276 430 H1126'

export function WaterFlow({ running, direction, speed, id }: { running: boolean; direction: number; speed: number; id: string }) {
  const route = useRef<SVGPathElement>(null)
  const layer = useRef<SVGGElement>(null)
  const offset = useRef(0)
  useEffect(() => {
    const path = route.current
    const group = layer.current
    if (!path || !group) return
    const length = path.getTotalLength()
    const count = Math.round(length / 68)
    const arrows = Array.from({ length: count }, () => {
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      arrow.setAttribute('d', 'M8 0 L1 -5 V-2 H-7 V2 H1 V5 Z')
      arrow.setAttribute('fill', '#f7fcff')
      group.appendChild(arrow)
      return arrow
    })
    const wrap = (value: number) => ((value % length) + length) % length
    const render = () => arrows.forEach((arrow, index) => {
      const distance = wrap(index * length / count + offset.current)
      const point = path.getPointAtLength(distance)
      const before = path.getPointAtLength(wrap(distance - .5))
      const after = path.getPointAtLength(wrap(distance + .5))
      const angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI + (direction < 0 ? 180 : 0)
      arrow.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${angle})`)
    })
    let frameId = 0
    let last: number | null = null
    const frame = (time: number) => {
      if (last !== null && !document.hidden) {
        offset.current = wrap(offset.current + Math.min((time - last) / 1000, .08) * 72 * speed * direction)
        render()
      }
      last = time
      frameId = requestAnimationFrame(frame)
    }
    const resetClock = () => { last = null }
    render()
    if (running) frameId = requestAnimationFrame(frame)
    document.addEventListener('visibilitychange', resetClock)
    return () => {
      cancelAnimationFrame(frameId)
      document.removeEventListener('visibilitychange', resetClock)
      group.replaceChildren()
    }
  }, [running, direction, speed])
  return <g aria-hidden="true" pointerEvents="none">
    <defs><path ref={route} d={routePath} /><mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1200">
      <rect width="1920" height="1200" fill="black" /><path d={waterPath} fill="none" stroke="white" strokeWidth="24" strokeLinejoin="round" />
    </mask></defs>
    <g ref={layer} mask={`url(#${id})`} />
  </g>
}
