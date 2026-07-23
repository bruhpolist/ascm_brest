import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowDownUp,
  ArrowRight,
  CornerDownRight,
  FileText,
  Grid3X3,
  Maximize2,
  Minimize2,
  Move,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Rows3,
  Square,
  Trash2,
  Type,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { PageContainer } from '../../../shared/ui/page-container'

type Point = {
  x: number
  y: number
}

type SchemeElementKind =
  | 'oil_switch'
  | 'fider_switch'
  | 'bus_separator'
  | 'section_separator'
  | 'grounding'
  | 'transistor'
  | 'section_name'
  | 'fider_name'
  | 'rectifier'
  | 'green_text'
  | 'double_y_indicator'
  | 'shsn_label'
  | 'voltage_bus'

type VoltageBusColor = 'purple' | 'red' | 'blue'

type SchemeElement = {
  id: string
  kind: SchemeElementKind
  label: string
  x: number
  y: number
  rotation: number
  scale: number
  width?: number
  height?: number
  busColor?: VoltageBusColor
  textOffsetX?: number
  textOffsetY?: number
}

type SchemeLine = {
  id: string
  label: string
  points: Point[]
  stroke: string
  hasArrow: boolean
}

type Selected =
  | { type: 'element'; id: string }
  | { type: 'line'; id: string }
  | { type: 'line-point'; id: string; pointIndex: number }
  | null

type DragState =
  | {
      type: 'element'
      id: string
      start: Point
      origin: Point
    }
  | {
      type: 'line-point'
      id: string
      pointIndex: number
    }
  | {
      type: 'pan'
      startClient: Point
      originCenter: Point
    }

type Tool = {
  kind: SchemeElementKind
  label: string
  description: string
  icon: LucideIcon
}

const GRID_SIZE = 5
const SNAP_DISTANCE = 14
const CANVAS_WIDTH = 1200
const CANVAS_HEIGHT = 720

const busColorMap: Record<VoltageBusColor, { label: string; stroke: string; fill: string }> = {
  purple: { label: '10 кВ', stroke: '#8000ff', fill: '#8000ff' },
  red: { label: '-0.6 кВ', stroke: '#c93f3f', fill: '#c93f3f' },
  blue: { label: '+0.6 кВ', stroke: '#0000ff', fill: '#0000ff' },
}

const tools: Tool[] = [
  {
    kind: 'oil_switch',
    label: 'Масляный выключатель',
    description: 'oil_switch из SVG',
    icon: Square,
  },
  {
    kind: 'fider_switch',
    label: 'Линейный выключатель',
    description: 'switch внутри fider',
    icon: Zap,
  },
  {
    kind: 'bus_separator',
    label: 'Шинный разделитель',
    description: 'bus_separator / ШР',
    icon: ArrowDownUp,
  },
  {
    kind: 'section_separator',
    label: 'Секционный разделитель',
    description: 'section_separator',
    icon: Rows3,
  },
  {
    kind: 'grounding',
    label: 'Заземление',
    description: 'grounding',
    icon: CornerDownRight,
  },
  {
    kind: 'transistor',
    label: 'Транзистор',
    description: 'transistor из SVG',
    icon: Square,
  },
  {
    kind: 'rectifier',
    label: 'Трансформатор',
    description: 'rectifier',
    icon: Grid3X3,
  },
  {
    kind: 'double_y_indicator',
    label: 'Индикатор Y',
    description: 'Component 16',
    icon: Grid3X3,
  },
  {
    kind: 'shsn_label',
    label: 'ШСН',
    description: 'Оранжевая метка ШСН',
    icon: FileText,
  },
  {
    kind: 'section_name',
    label: 'Название секции',
    description: 'section_name',
    icon: Type,
  },
  {
    kind: 'fider_name',
    label: 'Название фидера',
    description: 'fider_name',
    icon: FileText,
  },
  {
    kind: 'green_text',
    label: 'Зеленый блок',
    description: 'Информационный текстовый блок',
    icon: Type,
  },
  {
    kind: 'voltage_bus',
    label: 'Шина напряжения',
    description: '10 кВ, -0.6 кВ, +0.6 кВ',
    icon: Rows3,
  },
]

const labelsByKind: Record<SchemeElementKind, string> = {
  oil_switch: 'oil_switch',
  fider_switch: 'switch',
  bus_separator: 'ШР',
  section_separator: 'СР',
  grounding: 'ЗН',
  transistor: 'transistor',
  section_name: 'Секционные\nразъединители',
  fider_name: 'Свободное\nредактирование\nтекста',
  rectifier: 'А 0.00',
  green_text: 'U 0.00',
  double_y_indicator: 'Y',
  shsn_label: 'ШСН',
  voltage_bus: '10 кВ',
}

const elementSize: Record<SchemeElementKind, { width: number; height: number }> = {
  oil_switch: { width: 64, height: 64 },
  fider_switch: { width: 56, height: 56 },
  bus_separator: { width: 60, height: 60 },
  section_separator: { width: 60, height: 60 },
  grounding: { width: 76, height: 54 },
  transistor: { width: 32, height: 36 },
  section_name: { width: 86, height: 38 },
  fider_name: { width: 90, height: 50 },
  rectifier: { width: 56, height: 56 },
  green_text: { width: 72, height: 30 },
  double_y_indicator: { width: 28, height: 28 },
  shsn_label: { width: 52, height: 39 },
  voltage_bus: { width: 420, height: 42 },
}

const initialElements: SchemeElement[] = [
  {
    id: 'voltage_bus-1',
    kind: 'voltage_bus',
    label: '10 кВ',
    x: 112,
    y: 92,
    rotation: 0,
    scale: 1,
    width: 520,
    busColor: 'purple',
  },
  {
    id: 'section_name-2',
    kind: 'section_name',
    label: 'Рабочий\nВвод',
    x: 360,
    y: 42,
    rotation: 0,
    scale: 1,
  },
  {
    id: 'bus_separator-3',
    kind: 'bus_separator',
    label: 'ШР',
    x: 387,
    y: 150,
    rotation: 0,
    scale: 1,
  },
  {
    id: 'oil_switch-4',
    kind: 'oil_switch',
    label: 'ВВ',
    x: 387,
    y: 280,
    rotation: 0,
    scale: 1,
  },
  {
    id: 'rectifier-5',
    kind: 'rectifier',
    label: 'А 0.00',
    x: 387,
    y: 420,
    rotation: 0,
    scale: 1,
    textOffsetX: 54,
    textOffsetY: 8,
  },
  {
    id: 'fider_name-6',
    kind: 'fider_name',
    label: 'Свободное\nредактирование\nтекста',
    x: 350,
    y: 535,
    rotation: 0,
    scale: 1,
  },
]

const initialLines: SchemeLine[] = [
  {
    id: 'line-1',
    label: 'Вертикальная линия',
    points: [
      { x: 387, y: 110 },
      { x: 387, y: 252 },
      { x: 387, y: 392 },
      { x: 387, y: 525 },
    ],
    stroke: '#8000ff',
    hasArrow: true,
  },
  {
    id: 'line-2',
    label: 'Линия с изгибом',
    points: [
      { x: 420, y: 252 },
      { x: 560, y: 252 },
      { x: 560, y: 360 },
    ],
    stroke: '#c93f3f',
    hasArrow: false,
  },
]

function snapValue(value: number) {
  return Math.round(value / GRID_SIZE) * GRID_SIZE
}

function snapPoint(point: Point, anchors: Point[] = []) {
  const nearestAnchor = anchors.find((anchor) => {
    const distance = Math.hypot(anchor.x - point.x, anchor.y - point.y)
    return distance <= SNAP_DISTANCE
  })

  if (nearestAnchor) {
    return nearestAnchor
  }

  return {
    x: snapValue(point.x),
    y: snapValue(point.y),
  }
}

function getElementSize(element: SchemeElement) {
  const base = elementSize[element.kind]

  return {
    width: element.width ?? base.width,
    height: element.height ?? base.height,
  }
}

function getElementAnchors(element: SchemeElement): Point[] {
  const size = getElementSize(element)
  const width = size.width * element.scale
  const height = size.height * element.scale

  return [
    { x: element.x, y: element.y },
    { x: element.x + width / 2, y: element.y },
    { x: element.x - width / 2, y: element.y },
    { x: element.x, y: element.y - height / 2 },
    { x: element.x, y: element.y + height / 2 },
  ]
}

function getPointerPoint(event: PointerEvent<SVGElement>) {
  const svg =
    event.currentTarget instanceof SVGSVGElement
      ? event.currentTarget
      : event.currentTarget.ownerSVGElement

  if (!svg) {
    return { x: event.clientX, y: event.clientY }
  }

  const point = svg.createSVGPoint()
  point.x = event.clientX
  point.y = event.clientY

  return point.matrixTransform(svg.getScreenCTM()?.inverse())
}

function splitLines(label: string) {
  return label.split('\n')
}

function renderMultilineText(label: string, x: number, y: number, fontSize = 9) {
  return splitLines(label).map((line, index) => (
    <tspan key={`${line}-${index}`} x={x} y={index === 0 ? y : undefined} dy={index === 0 ? 0 : fontSize + 3}>
      {line}
    </tspan>
  ))
}

function getTextOffset(element: SchemeElement, fallbackX: number, fallbackY: number) {
  return {
    x: element.textOffsetX ?? fallbackX,
    y: element.textOffsetY ?? fallbackY,
  }
}

function hasDetachedText(element: SchemeElement) {
  return [
    'bus_separator',
    'grounding',
    'rectifier',
    'voltage_bus',
  ].includes(element.kind)
}

function getDefaultTextOffset(element: SchemeElement) {
  const size = getElementSize(element)

  if (element.kind === 'bus_separator') {
    return { x: -54, y: -28 }
  }

  if (element.kind === 'grounding') {
    return { x: 22, y: 4 }
  }

  if (element.kind === 'rectifier') {
    return { x: 54, y: 8 }
  }

  return { x: -size.width / 2, y: -18 }
}

function renderElement(element: SchemeElement, isSelected: boolean) {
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

  if (element.kind === 'oil_switch') {
    return (
      <>
        {selectionRect}
        <rect
          fill="#c93f3f"
          height="53"
          rx="0"
          stroke="#bfbfbf"
          strokeWidth="5"
          width="53"
          x="-26.5"
          y="-26.5"
        />
        <rect fill="#ffffff" height="35.56" rx="2" width="8.89" x="-4.45" y="-17.78" />
      </>
    )
  }

  if (element.kind === 'fider_switch') {
    return (
      <>
        {selectionRect}
        <rect
          fill="#c93f3f"
          height="53"
          rx="10.5"
          stroke="#bfbfbf"
          strokeWidth="5"
          width="53"
          x="-26.5"
          y="-26.5"
        />
        <rect fill="#ffffff" height="35.56" rx="2" width="8.89" x="-4.45" y="-17.78" />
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
        <rect fill="#c93f3f" height="44" stroke="#64748b" strokeWidth="4" width="44" x="-22" y="-22" />
        <path
          d="M0 -12.03C-1.7 -12.03 -3.08 -10.65 -3.08 -8.95V16.35H3.08V-8.95C3.08 -10.65 1.7 -12.03 0 -12.03Z"
          fill="#ffffff"
          stroke="#050505"
          strokeWidth="1.25"
        />
        <circle cx="0" cy="-9.67" fill="#ffffff" r="5.93" stroke="#050505" strokeWidth="1.48" />
        <circle cx="0" cy="17" fill="#ffffff" r="5.93" stroke="#050505" strokeWidth="1.48" />
      </>
    )
  }

  if (element.kind === 'section_separator') {
    return (
      <>
        {selectionRect}
        <rect
          fill="#c93f3f"
          height="44"
          stroke="#64748b"
          strokeWidth="4"
          transform="rotate(-90)"
          width="44"
          x="-22"
          y="-22"
        />
      </>
    )
  }

  if (element.kind === 'grounding') {
    const textOffset = getTextOffset(element, 22, 4)

    return (
      <>
        {selectionRect}
        <path
          d="M6.74 -14.89L14.96 -6.58L15.29 -6.24L15.29 -5.76L15.23 5.93L15.23 6.4L14.89 6.74L6.58 14.96L6.24 15.29L5.77 15.29L-5.92 15.23L-6.4 15.23L-6.73 14.89L-14.96 6.58L-15.29 6.24L-15.29 5.76L-15.23 -5.93L-15.23 -6.4L-14.89 -6.74L-6.58 -14.96L-6.24 -15.29L-5.76 -15.29L5.93 -15.23L6.4 -15.23L6.74 -14.89Z"
          fill="#696902"
          stroke="#64748b"
          strokeWidth="2.3"
        />
        <path
          d="M-0.1 -7.86C0.84 -7.86 1.6 -7.1 1.6 -6.16V8.3H-1.8V-6.16C-1.8 -7.1 -1.04 -7.86 -0.1 -7.86Z"
          fill="#ffffff"
          stroke="#050505"
          strokeWidth="0.85"
        />
        <circle cx="-0.1" cy="-8.71" fill="#ffffff" r="3.4" stroke="#050505" strokeWidth="0.85" />
        <circle cx="-0.1" cy="8.51" fill="#ffffff" r="3.4" stroke="#050505" strokeWidth="0.85" />
        <text className="constructor-svg-label constructor-svg-label--small" x={textOffset.x} y={textOffset.y}>
          {element.label}
        </text>
      </>
    )
  }

  if (element.kind === 'transistor') {
    return (
      <>
        {selectionRect}
        <rect fill="#f8fafc" height="24" stroke="#8000ff" strokeWidth="3" width="14" x="-7" y="-12" />
        <line stroke="#8000ff" strokeLinecap="round" strokeWidth="3" x1="0" x2="0" y1="-13.5" y2="15" />
      </>
    )
  }

  if (element.kind === 'rectifier') {
    const textOffset = getTextOffset(element, 54, 8)

    return (
      <>
        {selectionRect}
        <rect fill="#c93f3f" height="44" rx="3" stroke="#64748b" strokeWidth="4" width="44" x="-22" y="-22" />
        <line stroke="#000000" strokeWidth="3" x1="0" x2="0" y1="-17" y2="17" />
        <line stroke="#000000" strokeWidth="3" x1="-16" x2="16" y1="2.5" y2="2.5" />
        <path
          d="M1.1 2C0.5 2.6 -0.5 2.6 -1.1 2L-8.4 -6.9C-9.3 -8 -8.5 -9.5 -7.2 -9.5H7.2C8.5 -9.5 9.3 -8 8.4 -6.9L1.1 2Z"
          fill="#ffffff"
          stroke="#000000"
          strokeWidth="3"
        />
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
    return (
      <>
        {selectionRect}
        <rect fill="#ffffff" height={size.height} rx="3.5" stroke="#000000" width={size.width} x={-halfWidth} y={-halfHeight} />
        <text className="constructor-svg-label constructor-svg-label--tiny" textAnchor="middle" x="0" y={-halfHeight + 13}>
          {renderMultilineText(element.label, 0, -halfHeight + 13, 9)}
        </text>
      </>
    )
  }

  if (element.kind === 'green_text') {
    return (
      <>
        {selectionRect}
        <rect fill="#d1fff0" height="24" rx="3.5" stroke="#439944" width="64" x="-32" y="-12" />
        <text className="constructor-svg-label constructor-svg-label--small constructor-svg-label--green" textAnchor="middle" x="0" y="4">
          {element.label}
        </text>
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

function renderLine(line: SchemeLine, isSelected: boolean) {
  const points = line.points.map((point) => `${point.x},${point.y}`).join(' ')

  return (
    <g className="constructor-line">
      <polyline
        fill="none"
        markerEnd={line.hasArrow ? 'url(#constructor-arrow)' : undefined}
        points={points}
        stroke={line.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
      />
      <polyline
        className="constructor-line__hit-area"
        fill="none"
        points={points}
        stroke="transparent"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="18"
      />
      {isSelected &&
        line.points.map((point, index) => (
          <circle className="constructor-line-point" cx={point.x} cy={point.y} key={`${line.id}-${index}`} r="6" />
        ))}
    </g>
  )
}

export function ConstructorPage() {
  const [elements, setElements] = useState<SchemeElement[]>(initialElements)
  const [lines, setLines] = useState<SchemeLine[]>(initialLines)
  const [selected, setSelected] = useState<Selected>({ type: 'element', id: initialElements[0].id })
  const [dragState, setDragState] = useState<DragState | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isFullscreenClosing, setIsFullscreenClosing] = useState(false)
  const [isToolbarHidden, setIsToolbarHidden] = useState(false)
  const [canvasZoom, setCanvasZoom] = useState(1)
  const [canvasCenter, setCanvasCenter] = useState<Point>({ x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 })
  const nextElementId = useRef(initialElements.length + 1)
  const nextLineId = useRef(initialLines.length + 1)

  const selectedElement = useMemo(
    () =>
      selected?.type === 'element'
        ? elements.find((element) => element.id === selected.id) ?? null
        : null,
    [elements, selected],
  )
  const selectedLine = useMemo(
    () =>
      selected?.type === 'line' || selected?.type === 'line-point'
        ? lines.find((line) => line.id === selected.id) ?? null
        : null,
    [lines, selected],
  )
  const anchors = useMemo(() => elements.flatMap(getElementAnchors), [elements])
  const selectedTextOffsetDefaults = selectedElement ? getDefaultTextOffset(selectedElement) : null
  const canvasViewBox = useMemo(() => {
    const width = CANVAS_WIDTH / canvasZoom
    const height = CANVAS_HEIGHT / canvasZoom
    const x = canvasCenter.x - width / 2
    const y = canvasCenter.y - height / 2

    return `${x} ${y} ${width} ${height}`
  }, [canvasCenter.x, canvasCenter.y, canvasZoom])

  const updateCanvasZoom = (multiplier: number) => {
    setCanvasZoom((current) => Math.min(3, Math.max(0.25, Number((current * multiplier).toFixed(2)))))
  }

  const resetCanvasView = () => {
    setCanvasZoom(1)
    setCanvasCenter({ x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 })
  }

  const openFullscreen = () => {
    setIsFullscreenClosing(false)
    setIsExpanded(true)
  }

  const closeFullscreen = () => {
    setIsFullscreenClosing(true)
    window.setTimeout(() => {
      setIsExpanded(false)
      setIsFullscreenClosing(false)
    }, 180)
  }

  const updateElement = (id: string, patch: Partial<SchemeElement>) => {
    setElements((current) =>
      current.map((element) => (element.id === id ? { ...element, ...patch } : element)),
    )
  }

  const addElement = (kind: SchemeElementKind) => {
    const id = `${kind}-${nextElementId.current}`
    const index = elements.filter((element) => element.kind === kind).length + 1
    nextElementId.current += 1

    const element: SchemeElement = {
      id,
      kind,
      label: kind === 'voltage_bus' ? busColorMap.purple.label : `${labelsByKind[kind]}${index > 1 ? ` ${index}` : ''}`,
      x: snapValue(160 + (elements.length % 4) * 150),
      y: snapValue(160 + Math.floor(elements.length / 4) * 120),
      rotation: 0,
      scale: 1,
      ...(kind === 'voltage_bus' ? { width: 380, busColor: 'purple' as const } : {}),
      ...(kind === 'rectifier' ? { textOffsetX: 54, textOffsetY: 8 } : {}),
    }

    setElements((current) => [...current, element])
    setSelected({ type: 'element', id })
  }

  const addLine = (hasArrow: boolean, withBend = false) => {
    const id = `line-${nextLineId.current}`
    nextLineId.current += 1

    const baseX = 190 + (lines.length % 3) * 120
    const baseY = 620 - lines.length * 25
    const line: SchemeLine = {
      id,
      label: hasArrow ? 'Линия со стрелкой' : 'Линия',
      points: withBend
        ? [
            { x: baseX, y: baseY },
            { x: baseX + 120, y: baseY },
            { x: baseX + 120, y: baseY - 90 },
          ]
        : [
            { x: baseX, y: baseY },
            { x: baseX + 180, y: baseY },
          ],
      stroke: hasArrow ? '#2563eb' : '#111827',
      hasArrow,
    }

    setLines((current) => [...current, line])
    setSelected({ type: 'line', id })
  }

  const updateSelectedLine = (patch: Partial<SchemeLine>) => {
    if (!selectedLine) {
      return
    }

    setLines((current) =>
      current.map((line) => (line.id === selectedLine.id ? { ...line, ...patch } : line)),
    )
  }

  const addLinePoint = () => {
    if (!selectedLine) {
      return
    }

    const points = selectedLine.points
    const insertIndex = Math.max(1, Math.floor(points.length / 2))
    const previous = points[insertIndex - 1]
    const next = points[insertIndex] ?? points[points.length - 1]
    const point = {
      x: snapValue((previous.x + next.x) / 2),
      y: snapValue((previous.y + next.y) / 2),
    }

    updateSelectedLine({
      points: [...points.slice(0, insertIndex), point, ...points.slice(insertIndex)],
    })
  }

  const addLinePointAtSegment = (
    event: PointerEvent<SVGCircleElement>,
    line: SchemeLine,
    segmentIndex: number,
  ) => {
    event.preventDefault()
    event.stopPropagation()

    const previous = line.points[segmentIndex]
    const next = line.points[segmentIndex + 1]

    if (!previous || !next) {
      return
    }

    const point = snapPoint({
      x: (previous.x + next.x) / 2,
      y: (previous.y + next.y) / 2,
    })

    setLines((current) =>
      current.map((currentLine) =>
        currentLine.id === line.id
          ? {
              ...currentLine,
              points: [
                ...currentLine.points.slice(0, segmentIndex + 1),
                point,
                ...currentLine.points.slice(segmentIndex + 1),
              ],
            }
          : currentLine,
      ),
    )
    setSelected({ type: 'line-point', id: line.id, pointIndex: segmentIndex + 1 })
  }

  const removeSelected = useCallback(() => {
    if (!selected) {
      return
    }

    if (selected.type === 'element') {
      setElements((current) => current.filter((element) => element.id !== selected.id))
    } else {
      setLines((current) => current.filter((line) => line.id !== selected.id))
    }

    setSelected(null)
  }, [selected])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isEditableTarget =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable

      if (isEditableTarget || (event.key !== 'Delete' && event.key !== 'Backspace')) {
        return
      }

      event.preventDefault()
      removeSelected()
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [removeSelected])

  useEffect(() => {
    if (!isExpanded) {
      return
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isExpanded])

  const resetCanvas = () => {
    setElements(initialElements)
    setLines(initialLines)
    setSelected({ type: 'element', id: initialElements[0].id })
  }

  const handleElementPointerDown = (event: PointerEvent<SVGGElement>, element: SchemeElement) => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = getPointerPoint(event)

    setSelected({ type: 'element', id: element.id })
    setDragState({
      type: 'element',
      id: element.id,
      start: point,
      origin: { x: element.x, y: element.y },
    })
  }

  const handleLinePointerDown = (event: PointerEvent<SVGElement>, line: SchemeLine) => {
    event.preventDefault()
    event.stopPropagation()
    setSelected({ type: 'line', id: line.id })
  }

  const handleLinePointPointerDown = (
    event: PointerEvent<SVGCircleElement>,
    line: SchemeLine,
    pointIndex: number,
  ) => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    setSelected({ type: 'line-point', id: line.id, pointIndex })
    setDragState({ type: 'line-point', id: line.id, pointIndex })
  }

  const handleCanvasPointerDown = (event: PointerEvent<SVGRectElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setSelected(null)
    setDragState({
      type: 'pan',
      startClient: { x: event.clientX, y: event.clientY },
      originCenter: canvasCenter,
    })
  }

  const handleCanvasWheel = (event: WheelEvent<SVGSVGElement>) => {
    event.preventDefault()
    const svg = event.currentTarget
    const rect = svg.getBoundingClientRect()
    const viewWidth = CANVAS_WIDTH / canvasZoom
    const viewHeight = CANVAS_HEIGHT / canvasZoom
    const viewX = canvasCenter.x - viewWidth / 2
    const viewY = canvasCenter.y - viewHeight / 2
    const cursorX = viewX + ((event.clientX - rect.left) / rect.width) * viewWidth
    const cursorY = viewY + ((event.clientY - rect.top) / rect.height) * viewHeight
    const nextZoom = Math.min(3, Math.max(0.25, Number((canvasZoom * (event.deltaY > 0 ? 0.9 : 1.1)).toFixed(2))))
    const nextViewWidth = CANVAS_WIDTH / nextZoom
    const nextViewHeight = CANVAS_HEIGHT / nextZoom
    const ratioX = (event.clientX - rect.left) / rect.width
    const ratioY = (event.clientY - rect.top) / rect.height

    setCanvasZoom(nextZoom)
    setCanvasCenter({
      x: cursorX + nextViewWidth / 2 - ratioX * nextViewWidth,
      y: cursorY + nextViewHeight / 2 - ratioY * nextViewHeight,
    })
  }

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!dragState) {
      return
    }

    const rawPoint = getPointerPoint(event)

    if (dragState.type === 'element') {
      const nextPoint = snapPoint({
        x: dragState.origin.x + rawPoint.x - dragState.start.x,
        y: dragState.origin.y + rawPoint.y - dragState.start.y,
      })

      updateElement(dragState.id, nextPoint)
      return
    }

    if (dragState.type === 'pan') {
      const rect = event.currentTarget.getBoundingClientRect()
      const viewWidth = CANVAS_WIDTH / canvasZoom
      const viewHeight = CANVAS_HEIGHT / canvasZoom
      const scaleX = viewWidth / rect.width
      const scaleY = viewHeight / rect.height

      setCanvasCenter({
        x: dragState.originCenter.x - (event.clientX - dragState.startClient.x) * scaleX,
        y: dragState.originCenter.y - (event.clientY - dragState.startClient.y) * scaleY,
      })
      return
    }

    const nextPoint = snapPoint(rawPoint, anchors)
    setLines((current) =>
      current.map((line) =>
        line.id === dragState.id
          ? {
              ...line,
              points: line.points.map((point, index) =>
                index === dragState.pointIndex ? nextPoint : point,
              ),
            }
          : line,
      ),
    )
  }

  const pageClassName = [
    'constructor-page',
    isExpanded ? 'constructor-page--expanded' : '',
    dragState?.type === 'pan' ? 'constructor-page--panning' : '',
  ].filter(Boolean).join(' ')

  const constructorContent = (
    <>
      {isExpanded && (
        <button className="constructor-back-button" onClick={closeFullscreen} type="button">
          Назад
        </button>
      )}
      {!isExpanded && (
        <div className="constructor-page__heading">
          <div>
            <h1>Конструктор</h1>
            <p>Графический редактор однолинейных схем на базе элементов из schema_1.svg</p>
          </div>
        </div>
      )}

      <div className={`constructor-shell ${isToolbarHidden ? 'constructor-shell--toolbar-hidden' : ''}`}>
        {!isToolbarHidden && (
        <aside className="constructor-toolbar" aria-label="Панель элементов">
          <div>
            <p className="constructor-toolbar__eyebrow">Элементы SVG</p>
            <h2>Палитра схемы</h2>
          </div>

          <div className="constructor-tool-list">
            {tools.map((tool) => {
              const Icon = tool.icon

              return (
                <button className="constructor-tool" key={tool.kind} onClick={() => addElement(tool.kind)} type="button">
                  <span className="constructor-tool__icon">
                    <Icon aria-hidden="true" size={18} />
                  </span>
                  <span>
                    <strong>{tool.label}</strong>
                    <small>{tool.description}</small>
                  </span>
                  <Plus aria-hidden="true" size={17} />
                </button>
              )
            })}
          </div>

          <div className="constructor-line-actions">
            <button className="constructor-secondary-button" onClick={() => addLine(false)} type="button">
              <Plus aria-hidden="true" size={17} />
              Линия
            </button>
            <button className="constructor-secondary-button" onClick={() => addLine(true)} type="button">
              <ArrowRight aria-hidden="true" size={17} />
              Стрелка
            </button>
            <button className="constructor-secondary-button" onClick={() => addLine(true, true)} type="button">
              <CornerDownRight aria-hidden="true" size={17} />
              Излом 90°
            </button>
          </div>

          <div className="constructor-properties">
            <div className="constructor-properties__title">
              <Move aria-hidden="true" size={18} />
              <span>Свойства</span>
            </div>

            {selectedElement ? (
              <>
                <label>
                  Текст
                  <input
                    value={selectedElement.label}
                    onChange={(event) => updateElement(selectedElement.id, { label: event.target.value })}
                  />
                </label>

                <label>
                  Размер: {Math.round(selectedElement.scale * 100)}%
                  <input
                    max="2.4"
                    min="0.4"
                    onChange={(event) => updateElement(selectedElement.id, { scale: Number(event.target.value) })}
                    step="0.05"
                    type="range"
                    value={selectedElement.scale}
                  />
                </label>

                <label>
                  Поворот: {selectedElement.rotation}°
                  <input
                    max="360"
                    min="0"
                    onChange={(event) => updateElement(selectedElement.id, { rotation: Number(event.target.value) })}
                    step="15"
                    type="range"
                    value={selectedElement.rotation}
                  />
                </label>

                {selectedElement.kind === 'voltage_bus' && (
                  <>
                    <label>
                      Длина шины
                      <input
                        max="1200"
                        min="120"
                        onChange={(event) => updateElement(selectedElement.id, { width: Number(event.target.value) })}
                        step="10"
                        type="range"
                        value={selectedElement.width ?? elementSize.voltage_bus.width}
                      />
                    </label>
                    <label>
                      Тип шины
                      <select
                        onChange={(event) => {
                          const busColor = event.target.value as VoltageBusColor
                          updateElement(selectedElement.id, {
                            busColor,
                            label: busColorMap[busColor].label,
                          })
                        }}
                        value={selectedElement.busColor ?? 'purple'}
                      >
                        <option value="purple">10 кВ</option>
                        <option value="red">-0.6 кВ</option>
                        <option value="blue">+0.6 кВ</option>
                      </select>
                    </label>
                  </>
                )}

                {selectedTextOffsetDefaults && hasDetachedText(selectedElement) && (
                  <>
                    <label>
                      Текст по X: {selectedElement.textOffsetX ?? selectedTextOffsetDefaults.x}
                      <input
                        max="180"
                        min="-180"
                        onChange={(event) => updateElement(selectedElement.id, { textOffsetX: Number(event.target.value) })}
                        step="2"
                        type="range"
                        value={selectedElement.textOffsetX ?? selectedTextOffsetDefaults.x}
                      />
                    </label>
                    <label>
                      Текст по Y: {selectedElement.textOffsetY ?? selectedTextOffsetDefaults.y}
                      <input
                        max="180"
                        min="-180"
                        onChange={(event) => updateElement(selectedElement.id, { textOffsetY: Number(event.target.value) })}
                        step="2"
                        type="range"
                        value={selectedElement.textOffsetY ?? selectedTextOffsetDefaults.y}
                      />
                    </label>
                  </>
                )}
              </>
            ) : selectedLine ? (
              <>
                <label>
                  Название
                  <input
                    value={selectedLine.label}
                    onChange={(event) => updateSelectedLine({ label: event.target.value })}
                  />
                </label>
                <label>
                  Цвет линии
                  <select
                    onChange={(event) => updateSelectedLine({ stroke: event.target.value })}
                    value={selectedLine.stroke}
                  >
                    <option value="#111827">Черная</option>
                    <option value="#8000ff">Фиолетовая 10 кВ</option>
                    <option value="#c93f3f">Красная -0.6 кВ</option>
                    <option value="#0000ff">Синяя +0.6 кВ</option>
                    <option value="#439944">Зеленая</option>
                  </select>
                </label>
                <label className="constructor-checkbox">
                  <input
                    checked={selectedLine.hasArrow}
                    onChange={(event) => updateSelectedLine({ hasArrow: event.target.checked })}
                    type="checkbox"
                  />
                  Стрелка на конце
                </label>
                <button className="constructor-secondary-button" onClick={addLinePoint} type="button">
                  <Plus aria-hidden="true" size={17} />
                  Добавить точку изгиба
                </button>
              </>
            ) : (
              <p className="constructor-empty-hint">Выберите элемент или линию, чтобы редактировать геометрию.</p>
            )}

            <button className="constructor-danger-button" disabled={!selected} onClick={removeSelected} type="button">
              <Trash2 aria-hidden="true" size={17} />
              Удалить выбранное
            </button>
            <button className="constructor-secondary-button" onClick={resetCanvas} type="button">
              <RotateCcw aria-hidden="true" size={17} />
              Вернуть пример
            </button>
          </div>
        </aside>
        )}

        <section className="constructor-canvas-card" aria-label="Холст конструктора">
          <div className="constructor-canvas-card__header">
            <div>
              <strong>Редактор схемы</strong>
              <span>Точки линий прилипают к сетке и ближайшим узлам элементов.</span>
            </div>
            <div className="constructor-canvas-controls">
              <span>{elements.length} элементов · {lines.length} линий · {Math.round(canvasZoom * 100)}%</span>
              <button
                aria-label={isToolbarHidden ? 'Показать панель инструментов' : 'Скрыть панель инструментов'}
                className="constructor-icon-button"
                onClick={() => setIsToolbarHidden((current) => !current)}
                title={isToolbarHidden ? 'Показать панель' : 'Скрыть панель'}
                type="button"
              >
                {isToolbarHidden ? <PanelLeftOpen aria-hidden="true" size={18} /> : <PanelLeftClose aria-hidden="true" size={18} />}
              </button>
              <button
                aria-label="Отдалить полотно"
                className="constructor-icon-button"
                onClick={() => updateCanvasZoom(0.8)}
                title="Отдалить"
                type="button"
              >
                <ZoomOut aria-hidden="true" size={18} />
              </button>
              <button
                className="constructor-zoom-reset"
                onClick={resetCanvasView}
                type="button"
              >
                100%
              </button>
              <button
                aria-label="Приблизить полотно"
                className="constructor-icon-button"
                onClick={() => updateCanvasZoom(1.25)}
                title="Приблизить"
                type="button"
              >
                <ZoomIn aria-hidden="true" size={18} />
              </button>
              <button
                aria-label={isExpanded ? 'Свернуть редактор' : 'Развернуть редактор на весь экран'}
                className="constructor-icon-button"
                onClick={isExpanded ? closeFullscreen : openFullscreen}
                title={isExpanded ? 'Свернуть' : 'На весь экран'}
                type="button"
              >
                {isExpanded ? <Minimize2 aria-hidden="true" size={18} /> : <Maximize2 aria-hidden="true" size={18} />}
              </button>
            </div>
          </div>

          <svg
            className="constructor-canvas"
            onPointerLeave={() => setDragState(null)}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDragState(null)}
            onWheel={handleCanvasWheel}
            viewBox={canvasViewBox}
          >
            <defs>
              <pattern height="24" id="constructor-grid" patternUnits="userSpaceOnUse" width="24">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e5e7eb" strokeWidth="1" />
              </pattern>
              <marker
                id="constructor-arrow"
                markerHeight="10"
                markerWidth="10"
                orient="auto"
                refX="8"
                refY="5"
                viewBox="0 0 10 10"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#2563eb" />
              </marker>
            </defs>
            <rect fill="#f8fafc" height="200000" width="200000" x="-100000" y="-100000" />
            <rect
              className="constructor-canvas__pan-surface"
              fill="url(#constructor-grid)"
              height="200000"
              onPointerDown={handleCanvasPointerDown}
              width="200000"
              x="-100000"
              y="-100000"
            />

            {lines.map((line) => {
              const isSelected = selected?.id === line.id && selected.type !== 'element'

              return (
                <g key={line.id}>
                  <g onPointerDown={(event) => handleLinePointerDown(event, line)}>
                    {renderLine(line, isSelected)}
                  </g>
                  {isSelected &&
                    line.points.map((point, index) => (
                      <circle
                        className="constructor-line-point constructor-line-point--handle"
                        cx={point.x}
                        cy={point.y}
                        key={`${line.id}-handle-${index}`}
                        onPointerDown={(event) => handleLinePointPointerDown(event, line, index)}
                        r="7"
                      />
                    ))}
                  {isSelected &&
                    line.points.slice(0, -1).map((point, index) => {
                      const nextPoint = line.points[index + 1]
                      const x = (point.x + nextPoint.x) / 2
                      const y = (point.y + nextPoint.y) / 2

                      return (
                        <g className="constructor-segment-control" key={`${line.id}-segment-${index}`}>
                          <circle
                            cx={x}
                            cy={y}
                            onPointerDown={(event) => addLinePointAtSegment(event, line, index)}
                            r="8"
                          />
                          <text x={x} y={y + 4}>+</text>
                        </g>
                      )
                    })}
                </g>
              )
            })}

            {elements.map((element) => (
              <g
                className="constructor-node"
                key={element.id}
                onPointerDown={(event) => handleElementPointerDown(event, element)}
                transform={`translate(${element.x} ${element.y}) rotate(${element.rotation}) scale(${element.scale})`}
              >
                {renderElement(element, selected?.type === 'element' && selected.id === element.id)}
              </g>
            ))}
          </svg>
        </section>
      </div>
    </>
  )

  if (isExpanded) {
    return createPortal(
      <div className={`constructor-fullscreen-root ${isFullscreenClosing ? 'constructor-fullscreen-root--closing' : ''}`}>
        <PageContainer className={pageClassName}>{constructorContent}</PageContainer>
      </div>,
      document.body,
    )
  }

  return <PageContainer className={pageClassName}>{constructorContent}</PageContainer>
}
