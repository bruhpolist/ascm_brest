import type { ConstructorSchemeDocument, SchemeElement } from '../ui/scheme-elements'

let context: CanvasRenderingContext2D | null | undefined
export function isAutoSizedLabel(element: SchemeElement) {
  return ['fider_name', 'section_name'].includes(element.kind) && element.autoSize !== false
}
export function getLabelTextMetrics(element: SchemeElement) {
  const fontSize = element.textFontSize ?? 10
  const lines = element.label.replace(/\r\n/g, '\n').split('\n')
  if (context === undefined && typeof document !== 'undefined') context = document.createElement('canvas').getContext('2d')
  if (context) context.font = `400 ${fontSize}px Inter, Arial, sans-serif`
  const textWidth = Math.max(0, ...lines.map((line) => context?.measureText(line).width ?? line.length * fontSize * .6))
  const lineHeight = fontSize * 1.3
  return { fontSize, lines, lineHeight, width: Math.ceil(textWidth) + 16, height: Math.ceil(lines.length * lineHeight) + 12 }
}
export function alignSchemeLabels(document: Pick<ConstructorSchemeDocument, 'elements' | 'lines'>) {
  const lines = new Map(document.lines.map((line) => [line.id, line]))
  return document.elements.map((element) => {
    const line = lines.get(element.labelLineId ?? '')
    if (!line?.points.length) return element
    const x = line.points.reduce((sum, point) => sum + point.x, 0) / line.points.length
    const y = element.labelTop !== undefined && isAutoSizedLabel(element) ? element.labelTop + getLabelTextMetrics(element).height * (element.scale || 1) / 2 : element.y
    return x === element.x && y === element.y ? element : { ...element, x, y }
  })
}
