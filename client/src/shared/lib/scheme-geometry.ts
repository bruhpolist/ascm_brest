import { getSectionControl } from './scheme-circuit'
import type { ConstructorSchemeDocument, SchemeElement, Point } from '../ui/scheme-elements'

// Imported Figma strokes are separate objects with small centre/endpoint offsets.
// Only orthogonal wires and nearby electrical symbols participate in this repair.
const tolerance = 6
const epsilon = .0001
const electricalKinds = new Set(['oil_switch', 'fider_switch', 'bus_separator', 'section_separator', 'cathode_separator', 'negative_separator', 'pzsh', 'grounding', 'rectifier', 'transistor', 'double_y_indicator', 'shsn_label', 'svg_asset', 'arrow_up', 'arrow_down', 'direction_indicator'])
type Axis = { value: number; start: number; end: number }
type Anchor = { value: number; position: number; priority: number }

function direction(a: Point, b: Point) {
  if (Math.abs(a.x - b.x) < epsilon) return 'vertical'
  if (Math.abs(a.y - b.y) < epsilon) return 'horizontal'
  return 'diagonal'
}
function groupAxes(axes: Axis[], anchors: Anchor[]) {
  const groups: Axis[][] = []
  const connected = (a: Axis, b: Axis) => a.start <= b.end + 64 && b.start <= a.end + 64
  for (const axis of [...axes].sort((a, b) => a.value - b.value || a.start - b.start)) {
    const group = groups.find(group => axis.value - group[0].value <= tolerance && group.some(other => connected(axis, other)))
    if (group) group.push(axis)
    else groups.push([axis])
  }
  return groups.map(group => {
    const low = group[0].value, high = Math.max(...group.map(axis => axis.value))
    const preferred = anchors.filter(anchor => anchor.value >= low - tolerance && anchor.value <= high + tolerance
      && group.some(axis => anchor.position >= axis.start - 32 && anchor.position <= axis.end + 32)
      && group.every(axis => Math.abs(axis.value - anchor.value) <= tolerance))
      .sort((a, b) => b.priority - a.priority || a.value - b.value)[0]
    const value = preferred?.value ?? group[Math.floor(group.length / 2)].value
    return { originals: group, value: Math.round(value * 1000) / 1000 }
  })
}
function along(element: SchemeElement, axes: Axis[], dimension: 'x' | 'y') {
  const across = dimension === 'x' ? 'y' : 'x'
  const extent = ((dimension === 'x' ? element.height : element.width) ?? 56) * (element.scale || 1) / 2 + tolerance
  return axes.some(axis => Math.abs(axis.value - element[dimension]) <= tolerance
    && element[across] + extent >= axis.start && element[across] - extent <= axis.end)
}

export function normalizeSchemeGeometry(document: ConstructorSchemeDocument): ConstructorSchemeDocument {
  const vertical: Axis[] = [], horizontal: Axis[] = []
  for (const line of document.lines) for (let i = 1; i < line.points.length; i++) {
    const a = line.points[i - 1], b = line.points[i], orientation = direction(a, b)
    if (orientation === 'vertical') vertical.push({ value: a.x, start: Math.min(a.y, b.y), end: Math.max(a.y, b.y) })
    if (orientation === 'horizontal') horizontal.push({ value: a.y, start: Math.min(a.x, b.x), end: Math.max(a.x, b.x) })
  }
  const mains = new Set(document.sections?.map(section => section.mainSwitchId))
  const xAnchors: Anchor[] = [], yAnchors: Anchor[] = []
  for (const element of document.elements) {
    if (!electricalKinds.has(element.kind)) continue
    const priority = mains.has(element.id) ? 4 : element.kind === 'pzsh' ? 3 : element.state !== undefined ? 2 : 1
    if (along(element, vertical, 'x')) xAnchors.push({ value: element.x, position: element.y, priority })
    if (along(element, horizontal, 'y')) yAnchors.push({ value: element.y, position: element.x, priority })
  }
  // The existing bus glyph runs from y-8 to y+16, its visible centre is y+4.
  for (const bus of document.elements.filter(element => element.kind === 'voltage_bus')) {
    const value = bus.y + 4 * (bus.scale || 1)
    horizontal.push({ value, start: bus.x - (bus.width ?? 420) / 2, end: bus.x + (bus.width ?? 420) / 2 })
    yAnchors.push({ value, position: bus.x, priority: 5 })
  }
  const xs = groupAxes(vertical, xAnchors), ys = groupAxes(horizontal, yAnchors)
  const snap = (value: number, position: number, groups: ReturnType<typeof groupAxes>) => {
    const group = groups.filter(group => group.originals.some(original => Math.abs(original.value - value) <= tolerance && position >= original.start - 64 && position <= original.end + 64))
      .sort((a, b) => Math.abs(a.value - value) - Math.abs(b.value - value))[0]
    return group && Math.abs(group.value - value) <= tolerance ? group.value : value
  }
  const lines = document.lines.map(line => {
    // Intentional diagonal cables are not converted to orthogonal geometry.
    if (line.points.some((point, index) => index && direction(line.points[index - 1], point) === 'diagonal')) return line
    const points = line.points.map(point => ({ x: snap(point.x, point.y, xs), y: snap(point.y, point.x, ys) }))
    for (let i = 1; i < line.points.length; i++) {
      const a = line.points[i - 1], b = line.points[i]
      if (direction(a, b) === 'vertical') points[i - 1].x = points[i].x = snap(a.x, (a.y + b.y) / 2, xs)
      else points[i - 1].y = points[i].y = snap(a.y, (a.x + b.x) / 2, ys)
    }
    if (points.every(point => point.x === points[0].x && point.y === points[0].y)
      && line.points.some(point => point.x !== line.points[0].x || point.y !== line.points[0].y)) {
      const distances = line.points.map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y))
      const index = distances.indexOf(Math.max(...distances))
      if (direction(line.points[0], line.points.at(-1)!) === 'vertical') points[index].y = line.points[index].y
      else points[index].x = line.points[index].x
    }
    return { ...line, points }
  })
  const elements = document.elements.map(element => {
    if (!electricalKinds.has(element.kind)) return element
    const x = along(element, vertical, 'x') ? snap(element.x, element.y, xs) : element.x
    const y = along(element, horizontal, 'y') ? snap(element.y, element.x, ys) : element.y
    return x === element.x && y === element.y ? element : { ...element, x, y }
  })
  for (const symbol of elements.filter(element => ['4c074.svg', '2f002.svg'].includes(element.assetKey ?? ''))) {
    const parent = elements.filter(element => (element.kind === 'grounding' || element.assetKey === 'c48b0.svg')
      && symbol.y > element.y && symbol.y - element.y < 42 && Math.abs(symbol.x - element.x) <= tolerance)
      .sort((a, b) => symbol.y - a.y - (symbol.y - b.y))[0]
    if (parent) {
      const index = elements.findIndex(element => element.id === symbol.id)
      elements[index] = { ...symbol, x: parent.x }
    }
  }
  const contacts = elements.filter(element => element.state !== undefined && element.kind !== 'status_label')
  const connectedLines = lines.map(line => {
    const points = line.points.map(point => ({ ...point }))
    if (points.every(point => point.x === points[0].x && point.y === points[0].y)) {
      const origin = points[0]
      const ports = contacts.flatMap(element => {
        if (Math.abs(element.x - origin.x) > epsilon) return []
        const radius = 28 * (element.scale || 1)
        return [element.y - radius, element.y + radius]
      }).filter(y => Math.abs(y - origin.y) > epsilon && Math.abs(y - origin.y) <= 12)
        .sort((a, b) => Math.abs(a - origin.y) - Math.abs(b - origin.y))
      if (ports.length) points[points.length - 1].y = Math.round(ports[0] * 1000) / 1000
    }
    for (const index of [0, points.length - 1]) {
      const point = points[index], neighbour = points[index === 0 ? 1 : index - 1]
      const orientation = direction(point, neighbour)
      if (orientation === 'diagonal') continue
      const dimension = orientation === 'vertical' ? 'y' : 'x', across = dimension === 'y' ? 'x' : 'y'
      const ports = contacts.flatMap(element => {
        const horizontal = Math.abs(Math.sin(element.rotation * Math.PI / 180)) > .99
        if (horizontal !== (orientation === 'horizontal') || Math.abs(element[across] - point[across]) > epsilon) return []
        const radius = (element.kind === 'grounding' ? 59 : 56) * (element.scale || 1) / 2
        return [element[dimension] - radius, element[dimension] + radius]
      }).filter(port => Math.abs(port - point[dimension]) <= tolerance
        && (port - point[dimension]) * (point[dimension] - neighbour[dimension]) > 0)
        .sort((a, b) => Math.abs(a - point[dimension]) - Math.abs(b - point[dimension]))
      if (ports.length) point[dimension] = Math.round(ports[0] * 1000) / 1000
    }
    return { ...line, points }
  })
  // A series circuit has one exact spine even if Figma split it into distant segments.
  for (const section of document.sections ?? []) {
    const main = getSectionControl({ ...document, elements }, section).main
    if (!main || Math.abs(Math.sin(main.rotation * Math.PI / 180)) > .99) continue
    for (let i = 0; i < elements.length; i++) {
      const element = elements[i]
      if (section.elementIds.includes(element.id) && electricalKinds.has(element.kind) && element.kind !== 'grounding'
        && Math.abs(element.x - main.x) <= tolerance) elements[i] = { ...element, x: main.x }
    }
    for (const line of connectedLines.filter(line => section.lineIds.includes(line.id))) {
      for (const point of line.points) if (Math.abs(point.x - main.x) <= tolerance) point.x = main.x
    }
  }
  // Trim the small overhangs left by separate perpendicular Figma strokes.
  // A contact port is a real endpoint, not a protruding junction, and stays put.
  const atPort = (point: Point) => elements.some(element => {
    if (element.state === undefined || element.kind === 'status_label') return false
    const horizontal = Math.abs(Math.sin(element.rotation * Math.PI / 180)) > .99
    const radius = (element.kind === 'grounding' ? 59 : 56) * (element.scale || 1) / 2
    return horizontal
      ? Math.abs(point.y - element.y) < epsilon && Math.abs(Math.abs(point.x - element.x) - radius) < .001
      : Math.abs(point.x - element.x) < epsilon && Math.abs(Math.abs(point.y - element.y) - radius) < .001
  })
  for (const line of connectedLines) for (const index of [0, line.points.length - 1]) {
    const point = line.points[index], neighbour = line.points[index === 0 ? 1 : index - 1]
    if (atPort(point)) continue
    const vertical = Math.abs(point.x - neighbour.x) < epsilon
    const horizontal = Math.abs(point.y - neighbour.y) < epsilon
    if (!vertical && !horizontal) continue
    const candidates: number[] = []
    for (const other of connectedLines) {
      if (other.id === line.id || other.stroke !== line.stroke) continue
      for (let i = 1; i < other.points.length; i++) {
        const a = other.points[i - 1], b = other.points[i]
        if (vertical && Math.abs(a.y - b.y) < epsilon && point.x >= Math.min(a.x, b.x) - 8 && point.x <= Math.max(a.x, b.x) + 8 && Math.abs(point.y - a.y) <= 8) candidates.push(a.y)
        if (horizontal && Math.abs(a.x - b.x) < epsilon && point.y >= Math.min(a.y, b.y) - 8 && point.y <= Math.max(a.y, b.y) + 8 && Math.abs(point.x - a.x) <= 8) candidates.push(a.x)
      }
    }
    const dimension = vertical ? 'y' : 'x'
    const nearest = candidates.sort((a, b) => Math.abs(a - point[dimension]) - Math.abs(b - point[dimension]))[0]
    if (nearest !== undefined && Math.abs(nearest - neighbour[dimension]) > epsilon) point[dimension] = nearest
  }
  return { ...document, elements, lines: connectedLines, geometryRevision: 2 }
}
