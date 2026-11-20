import { getElementSize, type ConstructorSchemeDocument, type SchemeSection } from '../../../shared/ui/scheme-elements'

export function getSectionBounds(document: ConstructorSchemeDocument, section: SchemeSection) {
  const elements = document.elements.filter((element) => section.elementIds.includes(element.id))
  const points = elements.flatMap((element) => {
    const size = getElementSize(element), scale = element.scale || 1
    return [{ x: element.x - size.width * scale / 2, y: element.y - size.height * scale / 2 }, { x: element.x + size.width * scale / 2, y: element.y + size.height * scale / 2 }]
  })
  if (!points.length) return { x: 0, y: 0, width: 300, height: 400 }
  const x = Math.min(...points.map((p) => p.x)) - 16, y = Math.min(...points.map((p) => p.y)) - 16
  return { x, y, width: Math.max(...points.map((p) => p.x)) - x + 16, height: Math.max(...points.map((p) => p.y)) - y + 16 }
}

export function getSchemeFrame(document: ConstructorSchemeDocument) {
  const bounds = document.canvas ?? getSectionBounds(document, { id: 'all', title: '', kind: '', elementIds: document.elements.map((e) => e.id), lineIds: [] })
  return { ...bounds, viewBox: `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}` }
}
