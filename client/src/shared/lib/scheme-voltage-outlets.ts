import type { ConstructorSchemeDocument, SchemeElement, SchemeLine } from '../ui/scheme-elements'

// The imported lower winding bundled its arrow inside the circle. Keep the
// two windings on their axis and render the outlet as a separate continuation.
export function prepareVoltageOutlets(document: ConstructorSchemeDocument): ConstructorSchemeDocument {
  if (document.voltageOutletRevision === 1) return document
  const elements = document.elements.map(element => ({ ...element }))
  const lines = [...document.lines]
  const sections = document.sections?.map(section => {
    if (!/^voltage-\d+$/.test(section.id)) return section
    const lower = elements.find(element => section.elementIds.includes(element.id)
      && ['308f5.svg', 'aea28.svg', '621d2.svg'].includes(element.assetKey ?? ''))
    const upper = elements.find(element => section.elementIds.includes(element.id) && element.assetKey === 'fd102.svg')
    if (!lower || !upper) return section
    const arrowId = `${lower.id}-outlet-arrow`, lineId = `${lower.id}-outlet-wire`
    lower.assetKey = '621d2.svg'
    lower.x = upper.x
    const arrowY = lower.y + 35
    if (!elements.some(element => element.id === arrowId)) {
      const arrow: SchemeElement = { id: arrowId, kind: 'svg_asset', assetKey: '3054b.svg', label: '', x: lower.x, y: arrowY, width: 23, height: 23, rotation: 0, scale: 1 }
      elements.push(arrow)
    }
    if (!lines.some(line => line.id === lineId)) {
      const line: SchemeLine = { id: lineId, label: '', hasArrow: false, stroke: '#c93f3f', points: [{ x: lower.x, y: lower.y + 10 }, { x: lower.x, y: arrowY - 5.75 }] }
      lines.push(line)
    }
    const caption = elements.find(element => section.elementIds.includes(element.id) && element.kind === 'plain_text' && /НТМИ/.test(element.label))
    if (caption && caption.y < arrowY + 23) { caption.y = arrowY + 23; caption.x = lower.x }
    return { ...section, elementIds: [...new Set([...section.elementIds, arrowId])], lineIds: [...new Set([...section.lineIds, lineId])] }
  })
  return { ...document, elements, lines, sections, voltageOutletRevision: 1 }
}
