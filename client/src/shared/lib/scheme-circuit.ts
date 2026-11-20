import type { ConstructorSchemeDocument, SchemeSection } from '../ui/scheme-elements'

export function getSectionControl(document: Pick<ConstructorSchemeDocument, 'elements'>, section: SchemeSection) {
  const devices = document.elements.filter((element) => section.elementIds.includes(element.id) && element.state !== undefined && element.kind !== 'status_label')
  const main = devices.find((element) => element.id === section.mainSwitchId)
    ?? devices.find((element) => element.kind === 'oil_switch')
    ?? (section.id === 'spare-breaker' ? devices.find((element) => element.kind === 'fider_switch') : undefined)
    ?? (section.id === 'sectional' || section.id.startsWith('return-') ? devices.find((element) => element.kind !== 'grounding') : undefined)
  const linked = main?.kind === 'oil_switch' && section.id.startsWith('aggregate-')
    ? devices.filter((element) => ['rectifier', 'fider_switch'].includes(element.kind)).sort((a, b) => Number(b.kind === 'rectifier') - Number(a.kind === 'rectifier'))
    : section.id === 'sectional' ? devices.filter((element) => element.id !== main?.id && element.kind !== 'grounding') : []
  const reserveIds = devices.filter((element) => element.id === section.reserveSwitchId || element.kind === 'pzsh'
    || section.id === 'spare-breaker' && element.kind === 'bus_separator' && element.y > (main?.y ?? Infinity)).map((element) => element.id)
  const directIds = devices.filter((element) => element.kind === 'grounding' || reserveIds.includes(element.id)).map((element) => element.id)
  return { devices, main, linked, reserveIds, directIds }
}
