import { getSectionControl } from './scheme-circuit'
import { alignSchemeLabels } from './scheme-labels'
import type { ConstructorSchemeDocument, SchemeElement, SchemeSection, SchemeSignal } from '../ui/scheme-elements'

export function isSwitchClosed(element: SchemeElement) {
  return (element.state ?? 'off') === (element.closedState ?? 'on')
}

export function getSectionTitle(document: ConstructorSchemeDocument, section: SchemeSection) {
  const label = document.elements.find((element) => element.id === section.labelElementId)?.label
  return label ? `${label}${section.kind === 'return-feeder' ? ' · −600 В' : ''}` : section.title
}

export function resolveSchemeSignals(document: Pick<ConstructorSchemeDocument, 'elements' | 'lines' | 'sections'>, stateElements = document.elements) {
  const elementsById = new Map(stateElements.map((element) => [element.id, element]))
  const outputColors = new Map((document.sections ?? []).map((section) => {
    const main = elementsById.get(section.mainSwitchId ?? '')
    const source = elementsById.get(section.sourceSwitchId ?? '')
    const reserve = elementsById.get(section.reserveSwitchId ?? '')
    const mainLive = main && isSwitchClosed(main) && (!source || isSwitchClosed(source))
    return [section.id, mainLive ? section.kind === 'return-feeder' ? '#0000ff' : '#c93f3f' : reserve && isSwitchClosed(reserve) ? '#16a34a' : '#111827']
  }))
  const color = (signal: SchemeSignal) => signal.part === 'source' ? document.sections?.find((section) => section.id === signal.sectionId)?.kind === 'return-feeder' ? '#0000ff' : '#c93f3f' : signal.part === 'reserve' && !['feeder', 'return-feeder'].includes(document.sections?.find(section => section.id === signal.sectionId)?.kind ?? '') ? '#16a34a' : outputColors.get(signal.sectionId) ?? '#111827'
  const circuits = (document.sections ?? []).filter(section => !['feeder', 'return-feeder'].includes(section.kind)).flatMap(section => {
    const main = getSectionControl({ elements: stateElements }, section).main
    return main ? [{ section, closed: isSwitchClosed(main) }] : []
  })
  const fixedSymbols = new Set(['4c074.svg', '2f002.svg', 'c48b0.svg', '773c1.svg', 'bc0c9.svg', '9f4ea.svg', 'cc8fa.svg'])
  const nativeColor = (stroke: string) => stroke.toLowerCase() === '#0000ff' ? '#0000ff' : '#c93f3f'
  return {
    elements: alignSchemeLabels(document).map(element => {
      const owners = circuits.filter(circuit => circuit.section.elementIds.includes(element.id))
      if (owners.length && element.kind === 'svg_asset' && !fixedSymbols.has(element.assetKey ?? '')) {
        return { ...element, signalColor: owners.every(owner => owner.closed) ? element.assetKey === 'a3418.svg' ? '#0000ff' : '#c93f3f' : '#111827' }
      }
      return element.signal ? { ...element, signalColor: color(element.signal) } : element
    }),
    lines: document.lines.map(line => {
      const owners = circuits.filter(circuit => circuit.section.lineIds.includes(line.id))
      if (owners.length) return { ...line, stroke: owners.every(owner => owner.closed) ? nativeColor(line.stroke) : '#111827' }
      return line.signal ? { ...line, stroke: color(line.signal) } : line
    }),
  }
}
