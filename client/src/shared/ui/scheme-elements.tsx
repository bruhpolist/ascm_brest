import { prepareVoltageOutlets } from '../lib/scheme-voltage-outlets'
import { normalizeSchemeGeometry } from '../lib/scheme-geometry'
import { alignSchemeLabels, getLabelTextMetrics, isAutoSizedLabel } from '../lib/scheme-labels'
export { isSwitchClosed, getSectionTitle, resolveSchemeSignals } from '../lib/scheme-topology'
import tp1Scheme from '../config/tp1-scheme.json'
import tp2Scheme from '../config/tp2-scheme.json'
import groundOn from '../../assets/figma/diagram-elements/02e37.svg'
import groundOff from '../../assets/figma/diagram-elements/211eb.svg'
import groundIconOn from '../../assets/figma/diagram-elements/ff0c4.svg'
import groundIconOff from '../../assets/figma/diagram-elements/2f69d.svg'
import separatorOn from '../../assets/figma/diagram-elements/2d704.svg'
import separatorOff from '../../assets/figma/diagram-elements/decc9.svg'
import lineOn from '../../assets/figma/diagram-elements/ba6c0.svg'
import lineOff from '../../assets/figma/diagram-elements/9b3b4.svg'
import rectifierIcon from '../../assets/figma/diagram-elements/22307.svg'
import transistorIcon from '../../assets/figma/diagram-elements/39264.svg'
import directionIcon from '../../assets/figma/diagram-elements/6502d.svg'
import arrowIcon from '../../assets/figma/diagram-elements/bdb15.svg'
import type { ReactNode } from 'react'
export type Point = {
  x: number
  y: number
}

export type SchemeElementKind =
  | 'arrow_up'
  | 'arrow_down'
  | 'direction_indicator'
  | 'negative_separator'
  | 'plain_text'
  | 'status_label'
  | 'measurement_label'
  | 'svg_asset'
  | 'oil_switch'
  | 'fider_switch'
  | 'bus_separator'
  | 'cathode_separator'
  | 'section_separator'
  | 'grounding'
  | 'transistor'
  | 'section_name'
  | 'fider_name'
  | 'rectifier'
  | 'pzsh'
  | 'green_text'
  | 'double_y_indicator'
  | 'shsn_label'
  | 'voltage_bus'

export type VoltageBusColor = 'purple' | 'positiveRed' | 'positiveGreen' | 'negativeBlue'
export type ElementState = 'on' | 'off'

export type SchemeElement = {
  id: string
  figmaNodeId?: string
  assetKey?: string
  controlLabel?: string
  backgroundColor?: string
  textColor?: string
  kind: SchemeElementKind
  label: string
  x: number
  y: number
  rotation: number
  scale: number
  width?: number
  height?: number
  busColor?: VoltageBusColor
  closedState?: ElementState
  signal?: SchemeSignal
  signalColor?: string
  state?: ElementState
  textOffsetX?: number
  textOffsetY?: number
  autoSize?: boolean
  labelLineId?: string
  labelTop?: number
  textFontSize?: number
}

export type SchemeSignal = { sectionId: string; part: 'source' | 'reserve' | 'output' }
export type SchemeSection = {
  messages?: Array<{ id: string; label: string; elementId?: string; active?: boolean }>
  hitAreas?: Array<{ x: number; y: number; width: number; height: number }>
  id: string
  title: string
  kind: string
  elementIds: string[]
  lineIds: string[]
  labelElementId?: string
  mainSwitchId?: string
  reserveSwitchId?: string
  sourceSwitchId?: string
}
export type SchemeLine = {
  signal?: SchemeSignal
  id: string
  label: string
  points: Point[]
  stroke: string
  hasArrow: boolean
}

export type ConstructorSchemeDocument = {
  schemeId?: string
  geometryRevision?: number
  voltageOutletRevision?: number
  substationNumber?: number
  canvas?: { x: number; y: number; width: number; height: number }
  sections?: SchemeSection[]
  version: 1
  exportedAt: string
  name: string
  elements: SchemeElement[]
  lines: SchemeLine[]
}

export const busColorMap: Record<VoltageBusColor, { label: string; stroke: string; fill: string }> = {
  purple: { label: '6 атм', stroke: '#8000ff', fill: '#8000ff' },
  positiveRed: { label: 'Подача', stroke: '#c93f3f', fill: '#c93f3f' },
  positiveGreen: { label: 'Резерв', stroke: '#16a34a', fill: '#16a34a' },
  negativeBlue: { label: 'Обратная линия', stroke: '#0000ff', fill: '#0000ff' },
}

export const elementSize: Record<SchemeElementKind, { width: number; height: number }> = {
  plain_text: { width: 120, height: 24 }, status_label: { width: 80, height: 40 }, measurement_label: { width: 44, height: 24 }, svg_asset: { width: 24, height: 24 },
  arrow_up: { width: 46, height: 78 }, arrow_down: { width: 46, height: 78 },
  direction_indicator: { width: 49, height: 48 }, negative_separator: { width: 56, height: 56 },
  oil_switch: { width: 64, height: 64 },
  fider_switch: { width: 56, height: 56 },
  bus_separator: { width: 60, height: 60 },
  cathode_separator: { width: 56, height: 56 },
  section_separator: { width: 60, height: 60 },
  grounding: { width: 76, height: 54 },
  transistor: { width: 32, height: 36 },
  section_name: { width: 86, height: 38 },
  fider_name: { width: 90, height: 50 },
  rectifier: { width: 56, height: 56 },
  pzsh: { width: 56, height: 56 },
  green_text: { width: 72, height: 30 },
  double_y_indicator: { width: 28, height: 28 },
  shsn_label: { width: 52, height: 39 },
  voltage_bus: { width: 420, height: 42 },
}

export function getElementSize(element: SchemeElement) {
  const base = elementSize[element.kind]
  if (isAutoSizedLabel(element)) {
    const { width, height } = getLabelTextMetrics(element)
    return { width, height }
  }

  return {
    width: element.width ?? base.width,
    height: element.height ?? base.height,
  }
}

function splitTextForBox(label: string, maxChars: number) {
  const lines: string[] = []

  label.split('\n').forEach((sourceLine) => {
    const words = sourceLine.trim().split(/\s+/).filter(Boolean)

    if (words.length === 0) {
      lines.push('')
      return
    }

    words.forEach((word) => {
      const lastLine = lines[lines.length - 1] ?? ''

      if (!lastLine) {
        lines.push(word)
        return
      }

      if (`${lastLine} ${word}`.length <= maxChars) {
        lines[lines.length - 1] = `${lastLine} ${word}`
        return
      }

      lines.push(word)
    })
  })

  return lines.flatMap((line) => {
    if (line.length <= maxChars) {
      return line
    }

    const chunks: string[] = []

    for (let index = 0; index < line.length; index += maxChars) {
      chunks.push(line.slice(index, index + maxChars))
    }

    return chunks
  })
}

function getFittedTextLines(label: string, width: number, height: number, maxFontSize: number) {
  const horizontalPadding = 10
  const verticalPadding = 8

  for (let fontSize = maxFontSize; fontSize >= 5; fontSize -= 1) {
    const lineHeight = fontSize + 2
    const maxChars = Math.max(3, Math.floor((width - horizontalPadding) / (fontSize * 0.58)))
    const maxLines = Math.max(1, Math.floor((height - verticalPadding) / lineHeight))
    const lines = splitTextForBox(label, maxChars)

    if (lines.length <= maxLines) {
      return { fontSize, lineHeight, lines }
    }
  }

  const fontSize = 5
  const lineHeight = 7
  const maxChars = Math.max(3, Math.floor((width - horizontalPadding) / (fontSize * 0.58)))
  const maxLines = Math.max(1, Math.floor((height - verticalPadding) / lineHeight))
  const lines = splitTextForBox(label, maxChars).slice(0, maxLines)

  if (lines.length > 0) {
    const lastIndex = lines.length - 1
    lines[lastIndex] =
      lines[lastIndex].length > maxChars - 3
        ? `${lines[lastIndex].slice(0, Math.max(1, maxChars - 3))}...`
        : lines[lastIndex]
  }

  return { fontSize, lineHeight, lines }
}

function renderFittedBoxText(
  label: string,
  width: number,
  height: number,
  className = 'constructor-svg-label',
  maxFontSize = 10,
) {
  const fittedText = getFittedTextLines(label, width, height, maxFontSize)
  const startY = -((fittedText.lines.length - 1) * fittedText.lineHeight) / 2 + fittedText.fontSize / 3

  return (
    <text
      className={className}
      style={{ fontSize: fittedText.fontSize }}
      textAnchor="middle"
      x="0"
      y={startY}
    >
      {fittedText.lines.map((line, index) => (
        <tspan key={`${line}-${index}`} x="0" dy={index === 0 ? 0 : fittedText.lineHeight}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

function getTextOffset(element: SchemeElement, fallbackX: number, fallbackY: number) {
  return {
    x: element.textOffsetX ?? fallbackX,
    y: element.textOffsetY ?? fallbackY,
  }
}

export function getElementState(element: SchemeElement): ElementState {
  return element.state ?? 'off'
}

function renderStatefulTile({
  children,
  cornerRadius = 12,
  element,
  offTone = 'red',
  onTone = 'green',
}: {
  children: ReactNode
  cornerRadius?: number
  element: SchemeElement
  offTone?: 'gray' | 'red' | 'yellow' | 'blue'
  onTone?: 'green'
}) {
  const state = getElementState(element)
  const tone = state === 'on' ? onTone : offTone
  const tones = {
    blue: { fill: '#0000ff', shadow: 'rgba(82,82,255,0.4)' },
    gray: { fill: '#cbd5e1', shadow: 'rgba(203,213,225,0.45)' },
    green: { fill: '#34c759', shadow: 'rgba(52,199,89,0.45)' },
    red: { fill: '#ff3b30', shadow: 'rgba(255,59,48,0.45)' },
    yellow: { fill: '#ffe100', shadow: 'rgba(255,225,0,0.45)' },
  }
  const toneColor = tones[tone]

  return (
    <g style={{ filter: `drop-shadow(0 4px 8px ${toneColor.shadow})` }}>
      <rect fill={toneColor.fill} height="56" rx={cornerRadius} width="56" x="-28" y="-28" />
      {children}
    </g>
  )
}

function renderLineSwitchIcon(state: ElementState) {
  return <image href={state === 'on' ? lineOn : lineOff} width="22" height="22" x="-11" y="-11" transform={`rotate(${state === 'on' ? -90 : 90})`} />
}
function renderSeparatorIcon(state: ElementState) {
  return <image href={state === 'on' ? separatorOn : separatorOff} width="22" height="30" x="-11" y="-15" />
}
function renderTransformerIcon() {
  return <image href={rectifierIcon} width="33" height="26" x="-16.5" y="-13" transform="rotate(90)" />
}
function renderGroundingIcon(state: ElementState) {
  return <image href={state === 'on' ? groundIconOn : groundIconOff} width="22" height="30" x="-11" y="-15" />
}

const diagramAssetMarkup = import.meta.glob<string>('../../assets/figma/diagram-elements/*.svg', { eager: true, query: '?raw', import: 'default' })

const diagramAssets = import.meta.glob<string>('../../assets/figma/diagram-elements/*.svg', { eager: true, query: '?url', import: 'default' })

export function renderElement(element: SchemeElement, isSelected: boolean) {
  const size = getElementSize(element)
  const halfWidth = size.width / 2
  const halfHeight = size.height / 2
  const busColor = busColorMap[element.busColor ?? 'purple']
  const selectionRect = isSelected ? (
    <rect
      className="constructor-selection"
      height={size.height + 14}
      rx="7"
      width={size.width + 14}
      x={-halfWidth - 7}
      y={-halfHeight - 7}
    />
  ) : null

  if (element.kind === 'svg_asset') {
    const href = diagramAssets[`../../assets/figma/diagram-elements/${element.assetKey}`]
    const signalColor = /^#[0-9a-f]{6}$/i.test(element.signalColor ?? '') ? element.signalColor : undefined
    const markup = diagramAssetMarkup[`../../assets/figma/diagram-elements/${element.assetKey}`]
    const prefix = `scheme-${encodeURIComponent(element.id).replace(/[^a-zA-Z0-9_-]/g, '_')}-`
    const contents = signalColor && markup ? markup.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
      .replace(/(stroke|fill)="(#[0-9a-fA-F]{3,8}|black|purple|red|blue|green)"/g, (match, attribute: string, value: string) => ['#fff', '#ffffff', '#ffffffff'].includes(value.toLowerCase()) ? match : `${attribute}="${signalColor}"`)
      .replace(/id="([^"]+)"/g, `id="${prefix}$1"`).replace(/url\(#([^)]*)\)/g, `url(#${prefix}$1)`) : null
    const viewBox = markup?.match(/viewBox="([^"]+)"/)?.[1] ?? `0 0 ${size.width} ${size.height}`
    return <>{selectionRect}{contents ? <svg fill="none" data-conductor-color={element.signalColor} x={-halfWidth} y={-halfHeight} width={size.width} height={size.height} viewBox={viewBox} overflow="visible" dangerouslySetInnerHTML={{ __html: contents }} /> : href ? <image href={href} width={size.width} height={size.height} x={-halfWidth} y={-halfHeight} /> : null}{element.label ? <text textAnchor="middle" x="0" y="3" style={{ fontSize: 10 }} fill={element.textColor ?? '#111827'}>{element.label}</text> : null}</>
  }
  if (element.kind === 'plain_text') {
    return <>{selectionRect}<g fill={element.textColor ?? '#111827'}>{renderFittedBoxText(element.label, size.width + 4, size.height + 4, 'scheme-plain-label', element.textFontSize ?? 14)}</g></>
  }
  if (element.kind === 'measurement_label' || element.kind === 'status_label') {
    const enabled = getElementState(element) === 'on'
    return <>{selectionRect}<rect width={size.width} height={size.height} x={-halfWidth} y={-halfHeight} rx="4" fill={element.kind === 'measurement_label' ? '#ffff00' : enabled ? '#d1fff0' : '#fee2e2'} stroke="#111827" />{renderFittedBoxText(element.label, size.width, size.height, 'scheme-plain-label', element.textFontSize ?? 12)}</>
  }
  if (element.kind === 'oil_switch') {
    return (
      <>
        {selectionRect}
        {renderStatefulTile({ children: renderLineSwitchIcon(getElementState(element)), element })}
      </>
    )
  }

  if (element.kind === 'fider_switch') {
    return (
      <>
        {selectionRect}
        {renderStatefulTile({
          children: renderLineSwitchIcon(getElementState(element)),
          cornerRadius: 24,
          element,
        })}
      </>
    )
  }

  if (element.kind === 'bus_separator') {
    const textOffset = getTextOffset(element, -54, -28)

    return (
      <>
        {selectionRect}
        <text className="constructor-svg-label" x={textOffset.x} y={textOffset.y}>
          {element.label}
        </text>
        {renderStatefulTile({
          children: renderSeparatorIcon(getElementState(element)),
          element,
        })}
      </>
    )
  }

  if (element.kind === 'cathode_separator') {
    const textOffset = getTextOffset(element, -54, -28)

    return (
      <>
        {selectionRect}
        <text className="constructor-svg-label" x={textOffset.x} y={textOffset.y}>
          {element.label}
        </text>
        {renderStatefulTile({
          children: renderSeparatorIcon(getElementState(element)),
          cornerRadius: 24,
          element,
        })}
      </>
    )
  }

  if (element.kind === 'section_separator') {
    return <>{selectionRect}{renderStatefulTile({ children: renderSeparatorIcon(getElementState(element)), element })}</>
  }

  if (element.kind === 'grounding') {
    const textOffset = getTextOffset(element, 22, 4)
    const state = getElementState(element)

    return (
      <>
        {selectionRect}
        <g style={{ filter: `drop-shadow(0 4px 8px ${state === 'on' ? 'rgba(52,199,89,0.45)' : 'rgba(255,225,0,0.45)'})` }}>
          <image href={state === 'on' ? groundOn : groundOff} width="59" height="59" x="-29.5" y="-29.5" />
          {renderGroundingIcon(state)}
        </g>
        <text className="constructor-svg-label constructor-svg-label--small" x={textOffset.x} y={textOffset.y}>
          {element.label}
        </text>
      </>
    )
  }

  if (element.kind === 'transistor' || element.kind === 'direction_indicator' || element.kind === 'arrow_up' || element.kind === 'arrow_down') {
    return <>{selectionRect}{element.kind === 'transistor'
      ? <image href={transistorIcon} x="-24.5" y="-25.5" width="49" height="59" />
      : element.kind === 'direction_indicator'
        ? <image href={directionIcon} x="-24.49815" y="-17.75" width="48.9963" height="47.25" />
        : <image href={arrowIcon} x="-23" y="-35" width="46" height="78" transform={element.kind === 'arrow_up' ? 'scale(1 -1)' : undefined} />}</>
  }
  if (element.kind === 'negative_separator') {
    return <>{selectionRect}{renderStatefulTile({ children: renderSeparatorIcon(getElementState(element)), cornerRadius: 24, element, offTone: 'blue' })}</>
  }

  if (element.kind === 'rectifier') {
    const textOffset = getTextOffset(element, 54, 8)

    return (
      <>
        {selectionRect}
        {renderStatefulTile({
          children: renderTransformerIcon(),
          element,
        })}
        <text
          className="constructor-svg-label constructor-svg-label--small"
          x={textOffset.x}
          y={textOffset.y}
        >
          {element.label}
        </text>
      </>
    )
  }

  if (element.kind === 'pzsh') {
    const textOffset = getTextOffset(element, -54, -28)

    return (
      <>
        {selectionRect}
        <text className="constructor-svg-label" x={textOffset.x} y={textOffset.y}>
          {element.label}
        </text>
        {renderStatefulTile({
          children: renderSeparatorIcon(getElementState(element) === 'on' ? 'off' : 'on'),
          cornerRadius: 24,
          element,
          offTone: 'gray',
        })}
      </>
    )
  }

  if (element.kind === 'double_y_indicator') {
    return (
      <>
        {selectionRect}
        <g transform="translate(-663 -373)">
          <text
            fill="#000000"
            fontFamily="Open Sans"
            fontSize="10"
            letterSpacing="0em"
            transform="translate(666 380) rotate(-180)"
          >
            <tspan x="0.202148" y="10.8794">Y</tspan>
          </text>
          <circle cx="663" cy="373" fill="none" r="9.5" stroke="#8000ff" transform="rotate(-180 663 373)" />
        </g>
      </>
    )
  }

  if (element.kind === 'shsn_label') {
    return (
      <>
        {selectionRect}
        <rect fill="#ff8000" height="31" rx="3.5" stroke="#000000" width="44" x="-22" y="-15.5" />
        <text className="constructor-svg-label constructor-svg-label--small" textAnchor="middle" x="0" y="4">
          {element.label}
        </text>
      </>
    )
  }

  if (element.kind === 'section_name' || element.kind === 'fider_name') {
    if (isAutoSizedLabel(element)) {
      const { fontSize, lines, lineHeight } = getLabelTextMetrics(element)
      return <>{selectionRect}<rect fill={element.backgroundColor ?? '#ffffff'} height={size.height} rx="3.5" stroke="#000000" width={size.width} x={-halfWidth} y={-halfHeight} />
        <text className="constructor-svg-label constructor-svg-label--tiny" style={{ fontSize }} textAnchor="middle" x="0" y={-((lines.length - 1) * lineHeight) / 2 + fontSize / 3}>
          {lines.map((line, index) => <tspan key={index} x="0" dy={index ? lineHeight : 0}>{line}</tspan>)}
        </text></>
    }

    return (
      <>
        {selectionRect}
        <rect fill={element.backgroundColor ?? '#ffffff'} height={size.height} rx="3.5" stroke="#000000" width={size.width} x={-halfWidth} y={-halfHeight} />
        {renderFittedBoxText(
          element.label,
          size.width,
          size.height,
          'constructor-svg-label constructor-svg-label--tiny',
          element.textFontSize ?? 10,
        )}
      </>
    )
  }

  if (element.kind === 'green_text') {
    return (
      <>
        {selectionRect}
        <rect
          fill="#d1fff0"
          height={size.height}
          rx="3.5"
          stroke="#439944"
          width={size.width}
          x={-halfWidth}
          y={-halfHeight}
        />
        {renderFittedBoxText(
          element.label,
          size.width,
          size.height,
          'constructor-svg-label constructor-svg-label--small constructor-svg-label--green',
          element.textFontSize ?? 12,
        )}
      </>
    )
  }

  const textOffset = getTextOffset(element, -halfWidth, -18)

  return (
    <>
      {selectionRect}
      <text className="constructor-svg-label" fill={busColor.fill} x={textOffset.x} y={textOffset.y}>
        {element.label}
      </text>
      <rect fill={busColor.fill} height="24" rx="8" width={size.width} x={-halfWidth} y="-8" />
    </>
  )
}


export function hasSwitchState(element: Pick<SchemeElement, 'kind'>) {
  return ['oil_switch', 'fider_switch', 'bus_separator', 'cathode_separator', 'grounding', 'pzsh', 'rectifier', 'negative_separator', 'section_separator', 'status_label'].includes(element.kind)
}
export function isSchemeDocument(value: unknown): value is ConstructorSchemeDocument {
  if (!value || typeof value !== 'object') return false
  const doc = value as ConstructorSchemeDocument
  if (doc.canvas && (![doc.canvas.x, doc.canvas.y, doc.canvas.width, doc.canvas.height].every(Number.isFinite) || doc.canvas.width <= 0 || doc.canvas.height <= 0)) return false
  if (doc.substationNumber !== undefined && (!Number.isInteger(doc.substationNumber) || doc.substationNumber < 1 || doc.substationNumber > 8)) return false
  if (doc.sections && (!Array.isArray(doc.sections) || !doc.sections.every((section) => section && typeof section.id === 'string' && typeof section.title === 'string' && typeof section.kind === 'string' && (!section.messages || Array.isArray(section.messages) && section.messages.every((message) => message && typeof message.id === 'string' && typeof message.label === 'string' && (message.active === undefined || typeof message.active === 'boolean') && (message.elementId === undefined || typeof message.elementId === 'string'))) && (!section.hitAreas || Array.isArray(section.hitAreas) && section.hitAreas.every((area) => area && [area.x, area.y, area.width, area.height].every(Number.isFinite) && area.width > 0 && area.height > 0)) && Array.isArray(section.elementIds) && section.elementIds.every((id) => typeof id === 'string') && Array.isArray(section.lineIds) && section.lineIds.every((id) => typeof id === 'string')))) return false
  return (doc.schemeId === undefined || typeof doc.schemeId === 'string') && doc.version === 1 && typeof doc.name === 'string' && Array.isArray(doc.elements) && Array.isArray(doc.lines)
    && doc.elements.every((e) => e && typeof e.id === 'string' && Object.hasOwn(elementSize, e.kind) && typeof e.label === 'string' && Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.rotation) && Number.isFinite(e.scale) && e.scale > 0 && (e.autoSize === undefined || typeof e.autoSize === 'boolean') && (e.labelLineId === undefined || typeof e.labelLineId === 'string') && (e.labelTop === undefined || Number.isFinite(e.labelTop)))
    && doc.lines.every((line) => line && typeof line.id === 'string' && Array.isArray(line.points) && line.points.length >= 2 && line.points.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)))
}
export const stationSchemeKey = (number: number) => `ascm:constructor:scheme:tp-${number}:v1`

export function readStoredScheme(key: string): ConstructorSchemeDocument | null {
  try {
    const raw = localStorage.getItem(key)
    const value: unknown = raw ? JSON.parse(raw) : null
    return isSchemeDocument(value) ? prepareSchemeDocument(value) : null
  } catch { return null }
}

const builtinSchemes: Record<number, ConstructorSchemeDocument> = { 1: tp1Scheme as ConstructorSchemeDocument, 2: tp2Scheme as ConstructorSchemeDocument }
export function hasDefaultScheme(number: number) { return Object.hasOwn(builtinSchemes, number) }
export function getDefaultScheme(number: number): ConstructorSchemeDocument | null {
  return builtinSchemes[number] ? prepareSchemeDocument(structuredClone(builtinSchemes[number])) : null
}

export function getAvailableSchemeNumbers() {
  return Array.from({ length: 8 }, (_, index) => index + 1).filter(number => hasDefaultScheme(number)
    || Boolean(readStoredScheme(stationSchemeKey(number))?.elements.length))
}

// Upgrade known source documents without replacing unrelated custom diagrams.
export function prepareSchemeDocument(document: ConstructorSchemeDocument): ConstructorSchemeDocument {
  if (document.schemeId) return { ...document, elements: alignSchemeLabels(document) }
  const base = builtinSchemes[document.substationNumber ?? 1]
  if (!base) return { ...document, elements: alignSchemeLabels(document) }
  const elementDefaults = new Map(base.elements.map((element) => [element.id, element]))
  const lineDefaults = new Map(base.lines.map((line) => [line.id, line]))
  if (!document.elements.some((element) => elementDefaults.has(element.id))) return { ...document, elements: alignSchemeLabels(document) }
  const expanded = { ...document, sections: (document.sections ?? base.sections)?.map(section => ({ ...section,
    lineIds: [...new Set([...section.lineIds, ...(base.sections?.find(original => original.id === section.id)?.lineIds ?? []).filter(id => document.lines.some(line => line.id === id))])],
  })) }
  const outlets = prepareVoltageOutlets(expanded)
  const geometry = document.geometryRevision === 2 ? outlets : normalizeSchemeGeometry(outlets)
  const prepared = {
    ...geometry,
    sections: (geometry.sections ?? base.sections)?.map((section) => ({ ...section, messages: section.messages ?? base.sections?.find((original) => original.id === section.id)?.messages })),
    elements: geometry.elements.map((element) => {
      const defaults = elementDefaults.get(element.id)
      return { ...element, labelLineId: element.labelLineId ?? defaults?.labelLineId, labelTop: element.labelTop ?? defaults?.labelTop, closedState: element.closedState ?? defaults?.closedState, signal: element.signal ?? defaults?.signal,
        label: /свободное.*редактирование/is.test(element.label) && base.sections?.some((section) => section.labelElementId === element.id) ? defaults!.label : element.label }
    }),
    lines: geometry.lines.map((line) => ({ ...line, signal: line.signal?.part === 'reserve' && lineDefaults.get(line.id)?.signal?.part === 'output' ? lineDefaults.get(line.id)!.signal : line.signal ?? lineDefaults.get(line.id)?.signal })),
  }
  return { ...prepared, elements: alignSchemeLabels(prepared) }
}
