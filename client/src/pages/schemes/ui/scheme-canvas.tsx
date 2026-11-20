import { useMemo } from 'react'
import { getControlName } from '../../../shared/lib/scheme-controls'
import { getSchemeFrame, getSectionBounds } from '../model/scheme-bounds'
import { getSectionTitle, isSwitchClosed, renderElement, resolveSchemeSignals, type ConstructorSchemeDocument, type SchemeSection } from '../../../shared/ui/scheme-elements'

export function SchemeCanvas({ document, stateElements, zoom = 1, onDeviceAction, directControlIds = [], blockedActions = {}, onOpenSection, selectedDeviceId }: {
  document: ConstructorSchemeDocument
  stateElements?: ConstructorSchemeDocument['elements']
  zoom?: number
  onDeviceAction?: (id: string) => void
  directControlIds?: string[]
  blockedActions?: Record<string, string>
  onOpenSection?: (section: SchemeSection) => void
  selectedDeviceId?: string
}) {
  const frame = getSchemeFrame(document)
  const live = useMemo(() => resolveSchemeSignals(document, stateElements), [document, stateElements])
  const activate = (event: React.KeyboardEvent, action: () => void) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action() } }
  return <svg aria-label={document.name} className="schemes-imported-svg" role="group" style={{ height: frame.height * zoom, width: frame.width * zoom }} viewBox={frame.viewBox} xmlns="http://www.w3.org/2000/svg">
    <defs><marker id="schemes-import-arrow" markerHeight="10" markerWidth="10" orient="auto" refX="8" refY="5" viewBox="0 0 10 10"><path d="M 0 0 L 10 5 L 0 10 z" fill="#2563eb" /></marker></defs>
    <rect fill="#f8fafc" height={frame.height} width={frame.width} x={frame.x} y={frame.y} />
    {onOpenSection ? document.sections?.map((section) => {
      const bounds = getSectionBounds(document, section), title = getSectionTitle(document, section)
      return <g key={section.id} className="scheme-section-hit" role="link" tabIndex={0} aria-label={`Открыть участок: ${title}`} onPointerDown={(event) => event.stopPropagation()} onClick={() => onOpenSection(section)} onKeyDown={(event) => activate(event, () => onOpenSection(section))}>
        <title>{title} — открыть детальную схему</title>{(section.hitAreas ?? [bounds]).map((area, index) => <rect key={index} {...area} rx="8" />)}
      </g>
    }) : null}
    {live.lines.map((line) => <polyline className="scheme-wire" data-line-id={line.id} fill="none" key={line.id} markerEnd={line.hasArrow ? 'url(#schemes-import-arrow)' : undefined} points={line.points.map((point) => `${point.x},${point.y}`).join(' ')} stroke={line.stroke || '#2563eb'} strokeLinecap="butt" strokeLinejoin="round" strokeWidth="3" />)}
    {live.elements.map((element) => {
      const action = onDeviceAction && directControlIds.includes(element.id) ? () => onDeviceAction(element.id) : undefined
      const blockedReason = blockedActions[element.id]
      const owner = document.sections?.find((section) => section.elementIds.includes(element.id))
      const label = owner ? getControlName(document, owner, element) : element.controlLabel || element.label || element.kind
      return <g className={`schemes-imported-node${selectedDeviceId === element.id ? ' scheme-device-selected' : ''}${blockedReason ? ' scheme-device-blocked' : ''}`} role={action ? 'button' : undefined} tabIndex={action ? 0 : undefined} aria-disabled={blockedReason ? true : undefined} aria-label={action ? `${label}: ${isSwitchClosed(element) ? 'включено' : 'отключено'}${blockedReason ? `. ${blockedReason}` : ''}` : undefined}  onPointerDown={(event) => { if (action) event.stopPropagation() }} onClick={(event) => { if (action) { event.stopPropagation(); if (!blockedReason) action() } }} onKeyDown={(event) => { if (blockedReason && ['Enter', ' '].includes(event.key)) event.preventDefault(); else if (action) activate(event, action) }} key={element.id} data-element-id={element.id} transform={`translate(${element.x} ${element.y}) rotate(${element.rotation || 0}) scale(${element.scale || 1})`}>
        {blockedReason ? <title>{blockedReason}</title> : null}
        {renderElement(element, selectedDeviceId === element.id)}
      </g>
    })}
  </svg>
}
