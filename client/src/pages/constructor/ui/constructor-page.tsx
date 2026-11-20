import { isAutoSizedLabel } from '../../../shared/lib/scheme-labels'
import { useSchemeFonts } from '../../../shared/lib/use-scheme-fonts'
import { renderElement, getElementSize, getDefaultScheme, prepareSchemeDocument, resolveSchemeSignals, hasSwitchState, isSchemeDocument, readStoredScheme, stationSchemeKey, busColorMap, elementSize, type Point, type SchemeElementKind, type VoltageBusColor, type ElementState, type SchemeElement, type SchemeLine, type ConstructorSchemeDocument } from '../../../shared/ui/scheme-elements'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowDownUp,
  ArrowRight,
  CornerDownRight,
  Download,
  FileText,
  Grid3X3,
  Maximize2,
  Minimize2,
  MousePointer2,
  Move,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Rows3,
  Save,
  Square,
  Trash2,
  Type,
  Upload,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { PageContainer } from '../../../shared/ui/page-container'
import { CustomSelect } from '../../../shared/ui/custom-select'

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
      type: 'voltage-bus-resize'
      id: string
      side: 'left' | 'right'
      start: Point
      originX: number
      originWidth: number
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

type PlacementTool =
  | { type: 'element'; kind: SchemeElementKind }
  | { type: 'line'; hasArrow: boolean; withBend?: boolean }

type ToolCategory = {
  id: string
  label: string
  tools: Tool[]
}

type PaletteTab = 'auxiliary' | 'text'

const GRID_SIZE = 5
const SNAP_DISTANCE = 14
const CANVAS_WIDTH = 1200
const CANVAS_HEIGHT = 720
const CONSTRUCTOR_STORAGE_KEY = 'ascm:constructor:scheme:v1'

const tools: Tool[] = [
  { kind: 'arrow_up', label: 'Стрелка вверх', description: 'Направление потока вверх', icon: ArrowDownUp },
  { kind: 'arrow_down', label: 'Стрелка вниз', description: 'Направление потока вниз', icon: ArrowDownUp },
  { kind: 'direction_indicator', label: 'Указатель направления', description: 'Треугольный указатель из макета', icon: CornerDownRight },
  { kind: 'negative_separator', label: 'Разъединитель −600 В', description: 'Включён / отключён', icon: Zap },
  {
    kind: 'oil_switch',
    label: 'Масляный выключатель',
    description: 'Включен / отключен',
    icon: Square,
  },
  {
    kind: 'fider_switch',
    label: 'Линейный выключатель',
    description: 'Включен / отключен',
    icon: Zap,
  },
  {
    kind: 'bus_separator',
    label: 'Шинный разъединитель (ШР/КР)',
    description: 'РК: открыт / закрыт',
    icon: ArrowDownUp,
  },
  {
    kind: 'cathode_separator',
    label: 'Катодный разъединитель (КР)',
    description: 'КР',
    icon: ArrowDownUp,
  },
  {
    kind: 'section_separator',
    label: 'Секционный разъединитель',
    description: 'section_separator',
    icon: Rows3,
  },
  {
    kind: 'grounding',
    label: 'Заземление',
    description: 'Включено / отключено',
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
    label: 'МВ КВ',
    description: 'Включен / отключен',
    icon: Grid3X3,
  },
  {
    kind: 'pzsh',
    label: 'ПЗШ',
    description: 'Включен / отключен',
    icon: ArrowDownUp,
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
    description: '+600В, 10кВ',
    icon: Rows3,
  },
]

const topToolKinds: SchemeElementKind[] = [
  'oil_switch',
  'fider_switch',
  'bus_separator',
  'cathode_separator',
  'grounding',
  'rectifier',
  'pzsh',
  'voltage_bus',
]

const textToolKinds: SchemeElementKind[] = ['section_name', 'fider_name', 'green_text']

const topToolShortLabels: Partial<Record<SchemeElementKind, string>> = {
  oil_switch: 'МВ',
  fider_switch: 'ЛВ',
  bus_separator: 'РК',
  cathode_separator: 'КК',
}

const labelsByKind: Record<SchemeElementKind, string> = {
  plain_text: 'Текст', status_label: 'Состояние', measurement_label: 'А 0.00', svg_asset: '',
  arrow_up: '', arrow_down: '', direction_indicator: '', negative_separator: 'Т',
  oil_switch: 'oil_switch',
  fider_switch: 'switch',
  bus_separator: 'РК',
  cathode_separator: 'КК',
  section_separator: 'СЗ',
  grounding: 'ЗН',
  transistor: 'transistor',
  section_name: 'Секционные\nразъединители',
  fider_name: 'Свободное\nредактирование\nтекста',
  rectifier: 'А 0.00',
  pzsh: 'ПЗШ',
  green_text: 'U 0.00',
  double_y_indicator: 'Y',
  shsn_label: 'ШСН',
  voltage_bus: '6 атм',
}

const initialElements: SchemeElement[] = [
  {
    id: 'voltage_bus-1',
    kind: 'voltage_bus',
    label: '6 атм',
    x: 520,
    y: 92,
    rotation: 0,
    scale: 1,
    width: 860,
    busColor: 'purple',
  },
  {
    id: 'section_name-2',
    kind: 'section_name',
    label: 'Рабочая\nшина',
    x: 235,
    y: 42,
    rotation: 0,
    scale: 1,
    width: 112,
    height: 46,
  },
  {
    id: 'bus_separator-3',
    kind: 'bus_separator',
    label: 'РК1',
    x: 235,
    y: 150,
    rotation: 0,
    scale: 1,
    state: 'on',
  },
  {
    id: 'oil_switch-4',
    kind: 'oil_switch',
    label: 'МЗ1',
    x: 235,
    y: 280,
    rotation: 0,
    scale: 1,
    state: 'on',
  },
  {
    id: 'rectifier-5',
    kind: 'rectifier',
    label: 'МВ КВ 1',
    x: 235,
    y: 420,
    rotation: 0,
    scale: 1,
    state: 'on',
    textOffsetX: 54,
    textOffsetY: 8,
  },
  {
    id: 'fider_name-6',
    kind: 'fider_name',
    label: 'Масляный\nвыключатель МВ 1',
    x: 235,
    y: 535,
    rotation: 0,
    scale: 1,
    width: 116,
    height: 46,
  },
  {
    id: 'section_name-7',
    kind: 'section_name',
    label: 'Запасная\nшина',
    x: 535,
    y: 42,
    rotation: 0,
    scale: 1,
    width: 112,
    height: 46,
  },
  {
    id: 'bus_separator-8',
    kind: 'bus_separator',
    label: 'РК2',
    x: 535,
    y: 150,
    rotation: 0,
    scale: 1,
    state: 'off',
  },
  {
    id: 'oil_switch-9',
    kind: 'oil_switch',
    label: 'МЗ2',
    x: 535,
    y: 280,
    rotation: 0,
    scale: 1,
    state: 'off',
  },
  {
    id: 'rectifier-10',
    kind: 'rectifier',
    label: 'МВ КВ 2',
    x: 535,
    y: 420,
    rotation: 0,
    scale: 1,
    state: 'off',
    textOffsetX: 54,
    textOffsetY: 8,
  },
  {
    id: 'fider_name-11',
    kind: 'fider_name',
    label: 'Масляный\nвыключатель МВ 2',
    x: 535,
    y: 535,
    rotation: 0,
    scale: 1,
    width: 116,
    height: 46,
  },
  {
    id: 'section_name-12',
    kind: 'section_name',
    label: 'Датчик\nнапряжения № 1',
    x: 820,
    y: 42,
    rotation: 0,
    scale: 1,
    width: 128,
    height: 46,
  },
  {
    id: 'green_text-13',
    kind: 'green_text',
    label: 'Напряжение\n600 В',
    x: 820,
    y: 170,
    rotation: 0,
    scale: 1,
    width: 92,
    height: 42,
  },
  {
    id: 'section_name-14',
    kind: 'section_name',
    label: 'Секционные\nразъединители',
    x: 960,
    y: 42,
    rotation: 0,
    scale: 1,
    width: 128,
    height: 46,
  },
  {
    id: 'grounding-15',
    kind: 'grounding',
    label: 'ПЗШ',
    x: 960,
    y: 170,
    rotation: 0,
    scale: 1,
    state: 'on',
  },
]

const initialLines: SchemeLine[] = [
  {
    id: 'line-1',
    label: 'Питание рабочей шины',
    points: [
      { x: 235, y: 104 },
      { x: 235, y: 250 },
      { x: 235, y: 392 },
      { x: 235, y: 512 },
    ],
    stroke: '#8000ff',
    hasArrow: true,
  },
  {
    id: 'line-2',
    label: 'Фидер МВ 1',
    points: [
      { x: 265, y: 420 },
      { x: 382, y: 420 },
      { x: 382, y: 620 },
      { x: 980, y: 620 },
    ],
    stroke: '#c93f3f',
    hasArrow: false,
  },
  {
    id: 'line-3',
    label: 'Резервная подача',
    points: [
      { x: 535, y: 104 },
      { x: 535, y: 250 },
      { x: 535, y: 392 },
      { x: 535, y: 512 },
    ],
    stroke: '#8000ff',
    hasArrow: true,
  },
  {
    id: 'line-4',
    label: 'Фидер МВ 2',
    points: [
      { x: 565, y: 420 },
      { x: 690, y: 420 },
      { x: 690, y: 620 },
    ],
    stroke: '#0000ff',
    hasArrow: false,
  },
  {
    id: 'line-5',
    label: 'Контроль напряжения',
    points: [
      { x: 820, y: 104 },
      { x: 820, y: 148 },
    ],
    stroke: '#16a34a',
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

function hasDetachedText(element: SchemeElement) {
  return [
    'bus_separator',
    'cathode_separator',
    'grounding',
    'pzsh',
    'rectifier',
    'voltage_bus',
  ].includes(element.kind)
}

function isTextElement(element: Pick<SchemeElement, 'kind'>) {
  return ['section_name', 'fider_name', 'green_text', 'plain_text', 'status_label', 'measurement_label'].includes(element.kind)
}

function getDefaultTextOffset(element: SchemeElement) {
  const size = getElementSize(element)

  if (element.kind === 'bus_separator' || element.kind === 'cathode_separator' || element.kind === 'pzsh') {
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

function getElementState(element: SchemeElement): ElementState {
  return element.state ?? 'off'
}

function createSchemeElement(
  kind: SchemeElementKind,
  id: string,
  index: number,
  point: Point,
): SchemeElement {
  return {
    id,
    kind,
    label: kind === 'voltage_bus' ? busColorMap.purple.label : `${labelsByKind[kind]}${index > 1 ? ` ${index}` : ''}`,
    x: point.x,
    y: point.y,
    rotation: 0,
    scale: 1,
    ...(hasSwitchState({ kind }) ? { state: 'off' as const } : {}),
    ...(kind === 'voltage_bus' ? { width: 380, busColor: 'purple' as const } : {}),
    ...(kind === 'rectifier' ? { textOffsetX: 54, textOffsetY: 8 } : {}),
  }
}

function createSchemeDocument(elements: SchemeElement[], lines: SchemeLine[], substationNumber = 1, canvas?: ConstructorSchemeDocument['canvas'], sections?: ConstructorSchemeDocument['sections']): ConstructorSchemeDocument {
  return prepareSchemeDocument({
    elements,
    geometryRevision: 2,
    exportedAt: new Date().toISOString(),
    ...(canvas ? { canvas } : {}),
    ...(sections ? { sections } : {}),
    lines,
    substationNumber,
    name: `Тяговая подстанция №${substationNumber}`,
    version: 1,
  })
}

function getNextNumericId(items: Array<{ id: string }>) {
  return items.reduce((maxId, item) => {
    const [, suffix] = item.id.match(/-(\d+)$/) ?? []
    const numericId = Number(suffix)

    return Number.isFinite(numericId) ? Math.max(maxId, numericId + 1) : maxId
  }, 1)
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
        strokeLinecap="butt"
        strokeLinejoin="round"
        strokeWidth="3"
      />
      <polyline
        className="constructor-line__hit-area"
        fill="none"
        points={points}
        stroke="transparent"
        strokeLinecap="butt"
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
  useSchemeFonts()
  const [initialDocument] = useState(() => readStoredScheme(CONSTRUCTOR_STORAGE_KEY) ?? readStoredScheme(stationSchemeKey(1)) ?? getDefaultScheme(1))
  const initialBounds = initialDocument?.canvas
  const [substationNumber, setSubstationNumber] = useState(initialDocument?.substationNumber ?? 1)
  const [previousDocument, setPreviousDocument] = useState<ConstructorSchemeDocument | null>(null)
  const [schemeSections, setSchemeSections] = useState(initialDocument?.sections)
  const [canvasBounds, setCanvasBounds] = useState<ConstructorSchemeDocument['canvas']>(initialBounds)
  const [elements, setElements] = useState<SchemeElement[]>(initialDocument?.elements ?? initialElements)
  const [lines, setLines] = useState<SchemeLine[]>(initialDocument?.lines ?? initialLines)
  const [selected, setSelected] = useState<Selected>(null)
  const [dragState, setDragState] = useState<DragState | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isFullscreenClosing, setIsFullscreenClosing] = useState(false)
  const [isToolbarHidden, setIsToolbarHidden] = useState(false)
  const [isTopToolsHidden, setIsTopToolsHidden] = useState(false)
  const [isPropertiesHidden, setIsPropertiesHidden] = useState(false)
  const [activePaletteTab, setActivePaletteTab] = useState<PaletteTab>('auxiliary')
  const [placementTool, setPlacementTool] = useState<PlacementTool | null>(null)
  const [placementPoint, setPlacementPoint] = useState<Point | null>(null)
  const [canvasZoom, setCanvasZoom] = useState(initialBounds ? Math.min(1, CANVAS_WIDTH / (initialBounds.width + 40), CANVAS_HEIGHT / (initialBounds.height + 40)) : 1)
  const [canvasCenter, setCanvasCenter] = useState<Point>(initialBounds ? { x: initialBounds.x + initialBounds.width / 2, y: initialBounds.y + initialBounds.height / 2 } : { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 })
  const [schemeMessage, setSchemeMessage] = useState(initialDocument ? 'Загружена локально сохраненная схема' : 'Изменения не сохранены')
  const nextElementId = useRef(getNextNumericId(initialDocument?.elements ?? initialElements))
  const nextLineId = useRef(getNextNumericId(initialDocument?.lines ?? initialLines))
  const importInputRef = useRef<HTMLInputElement | null>(null)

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
  const liveScheme = useMemo(() => resolveSchemeSignals({ elements, lines, sections: schemeSections }), [elements, lines, schemeSections])
  const anchors = elements.flatMap(getElementAnchors)
  const selectedTextOffsetDefaults = selectedElement ? getDefaultTextOffset(selectedElement) : null
  const topTools = useMemo(() => tools.filter((tool) => topToolKinds.includes(tool.kind)), [])
  const paletteCategories = useMemo<ToolCategory[]>(
    () => [
      {
        id: 'auxiliary',
        label: 'Вспомогательные элементы',
        tools: tools.filter((tool) => !topToolKinds.includes(tool.kind) && !textToolKinds.includes(tool.kind)),
      },
      {
        id: 'text',
        label: 'Текст',
        tools: tools.filter((tool) => textToolKinds.includes(tool.kind)),
      },
    ],
    [],
  )
  const activePaletteCategory = paletteCategories.find((category) => category.id === activePaletteTab) ?? paletteCategories[0]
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

  const fitCanvas = (bounds?: ConstructorSchemeDocument['canvas']) => {
    setCanvasZoom(bounds ? Math.min(1, CANVAS_WIDTH / (bounds.width + 40), CANVAS_HEIGHT / (bounds.height + 40)) : 1)
    setCanvasCenter(bounds ? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 } : { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 })
  }

  const resetCanvasView = () => {
    fitCanvas(canvasBounds)
  }

  const applySchemeDocument = (input: ConstructorSchemeDocument, message: string) => {
    const document = prepareSchemeDocument(input)
    setSchemeSections(document.sections)
    setSubstationNumber(document.substationNumber ?? 1)
    setCanvasBounds(document.canvas)
    fitCanvas(document.canvas)
    setElements(document.elements)
    setLines(document.lines)
    setSelected(document.elements[0] ? { type: 'element', id: document.elements[0].id } : null)
    setPlacementTool(null)
    setPlacementPoint(null)
    setDragState(null)
    nextElementId.current = getNextNumericId(document.elements)
    nextLineId.current = getNextNumericId(document.lines)
    setSchemeMessage(message)
  }

  const selectSubstation = (number: number) => {
    setPreviousDocument(null)
    localStorage.setItem(stationSchemeKey(substationNumber), JSON.stringify(createSchemeDocument(elements, lines, substationNumber, canvasBounds, schemeSections)))
    const saved = readStoredScheme(stationSchemeKey(number)) ?? getDefaultScheme(number)
    applySchemeDocument(saved && isSchemeDocument(saved) ? saved : { ...createSchemeDocument(number === 1 ? initialElements : [], number === 1 ? initialLines : [], number) }, 'Схема подстанции выбрана')
  }
  const saveScheme = () => {
    const schemeDocument = createSchemeDocument(elements, lines, substationNumber, canvasBounds, schemeSections)

    localStorage.setItem(CONSTRUCTOR_STORAGE_KEY, JSON.stringify(schemeDocument))
    localStorage.setItem(stationSchemeKey(substationNumber), JSON.stringify(schemeDocument))
    setSchemeMessage(`Сохранено локально: ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`)
  }

  const exportScheme = () => {
    const schemeDocument = createSchemeDocument(elements, lines, substationNumber, canvasBounds, schemeSections)
    const blob = new Blob([JSON.stringify(schemeDocument, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `tp-${substationNumber}-scheme.json`
    link.click()
    URL.revokeObjectURL(url)
    setSchemeMessage('Экспорт схемы подготовлен')
  }

  const importScheme = async (file: File | undefined) => {
    if (!file) {
      return
    }

    try {
      const rawDocument = JSON.parse(await file.text()) as unknown

      if (!isSchemeDocument(rawDocument)) {
        setSchemeMessage('Файл не похож на экспорт конструктора')
        return
      }

      applySchemeDocument(rawDocument, `Импортировано: ${file.name}`)
    } catch {
      setSchemeMessage('Не удалось импортировать схему')
    } finally {
      if (importInputRef.current) {
        importInputRef.current.value = ''
      }
    }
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

  const startElementPlacement = (kind: SchemeElementKind) => {
    setPlacementTool({ type: 'element', kind })
    setPlacementPoint(null)
    setSelected(null)
    setDragState(null)
  }

  const startLinePlacement = (hasArrow: boolean, withBend = false) => {
    setPlacementTool({ type: 'line', hasArrow, withBend })
    setPlacementPoint(null)
    setSelected(null)
    setDragState(null)
  }

  const addElement = (kind: SchemeElementKind, point?: Point) => {
    const id = `${kind}-${nextElementId.current}`
    const index = elements.filter((element) => element.kind === kind).length + 1
    nextElementId.current += 1
    const element = createSchemeElement(
      kind,
      id,
      index,
      point ?? {
        x: snapValue(160 + (elements.length % 4) * 150),
        y: snapValue(160 + Math.floor(elements.length / 4) * 120),
      },
    )

    setElements((current) => [...current, element])
    setSelected({ type: 'element', id })
  }

  const addLine = (hasArrow: boolean, withBend = false, point?: Point) => {
    const id = `line-${nextLineId.current}`
    nextLineId.current += 1

    const baseX = point?.x ?? 190 + (lines.length % 3) * 120
    const baseY = point?.y ?? 620 - lines.length * 25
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
    const source = getDefaultScheme(substationNumber)
    const current = createSchemeDocument(elements, lines, substationNumber, canvasBounds, schemeSections)
    localStorage.setItem(`${stationSchemeKey(substationNumber)}:previous`, JSON.stringify(current))
    setPreviousDocument(current)
    if (source) applySchemeDocument(source, 'Загружена схема из макета. Предыдущая версия сохранена локально.')
    else applySchemeDocument(createSchemeDocument([], [], substationNumber), 'Создана пустая схема')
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

  const handleVoltageBusResizePointerDown = (
    event: PointerEvent<SVGCircleElement>,
    element: SchemeElement,
    side: 'left' | 'right',
  ) => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    setSelected({ type: 'element', id: element.id })
    setDragState({
      type: 'voltage-bus-resize',
      id: element.id,
      side,
      start: getPointerPoint(event),
      originX: element.x,
      originWidth: getElementSize(element).width,
    })
  }

  const handleCanvasPointerDown = (event: PointerEvent<SVGRectElement>) => {
    event.preventDefault()

    if (placementTool) {
      const point = snapPoint(getPointerPoint(event), anchors)

      if (placementTool.type === 'element') {
        addElement(placementTool.kind, point)
      } else {
        addLine(placementTool.hasArrow, placementTool.withBend, point)
      }

      setPlacementTool(null)
      setPlacementPoint(null)
      return
    }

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
    if (placementTool) {
      setPlacementPoint(snapPoint(getPointerPoint(event), anchors))
      return
    }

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

    if (dragState.type === 'voltage-bus-resize') {
      const deltaX = rawPoint.x - dragState.start.x
      const rawWidth =
        dragState.side === 'right'
          ? dragState.originWidth + deltaX
          : dragState.originWidth - deltaX
      const nextWidth = Math.max(GRID_SIZE, snapValue(rawWidth))
      const widthDelta = nextWidth - dragState.originWidth

      updateElement(dragState.id, {
        width: nextWidth,
        x: dragState.side === 'right'
          ? dragState.originX + widthDelta / 2
          : dragState.originX - widthDelta / 2,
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
    dragState?.type === 'voltage-bus-resize' ? 'constructor-page--resizing-horizontal' : '',
    placementTool ? 'constructor-page--placing' : '',
  ].filter(Boolean).join(' ')

  const placementPreviewElement =
    placementTool?.type === 'element' && placementPoint
      ? createSchemeElement(placementTool.kind, 'placement-preview', 1, placementPoint)
      : null

  const propertiesPanel = (
    <div className="constructor-properties constructor-properties--canvas">
      <div className="constructor-properties__title">
        <span>
          <Move aria-hidden="true" size={18} />
          Свойства
        </span>
        <button
          aria-label="Скрыть свойства"
          className="constructor-properties__hide"
          onClick={() => setIsPropertiesHidden(true)}
          title="Скрыть свойства"
          type="button"
        >
          <Minimize2 aria-hidden="true" size={16} />
        </button>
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

          {isTextElement(selectedElement) && (
            <>
              <label>
                Шрифт: {selectedElement.textFontSize ?? (selectedElement.kind === 'green_text' ? 12 : 10)}px
                <input
                  max="28"
                  min="5"
                  onChange={(event) => updateElement(selectedElement.id, { textFontSize: Number(event.target.value) })}
                  step="1"
                  type="range"
                  value={selectedElement.textFontSize ?? (selectedElement.kind === 'green_text' ? 12 : 10)}
                />
              </label>
              {['fider_name', 'section_name'].includes(selectedElement.kind) ? <label><input type="checkbox" checked={isAutoSizedLabel(selectedElement)} onChange={(event) => updateElement(selectedElement.id, { autoSize: event.target.checked })} />Размер по тексту</label> : null}
              <label>
                Ширина блока
                <input
                  min="24"
                  onChange={(event) => updateElement(selectedElement.id, { width: Number(event.target.value) })}
                  step="5"
                  type="number"
                  disabled={isAutoSizedLabel(selectedElement)}
                  value={getElementSize(selectedElement).width}
                />
              </label>
              <label>
                Высота блока
                <input
                  min="18"
                  onChange={(event) => updateElement(selectedElement.id, { height: Number(event.target.value) })}
                  step="5"
                  type="number"
                  disabled={isAutoSizedLabel(selectedElement)}
                  value={getElementSize(selectedElement).height}
                />
              </label>
            </>
          )}

          {hasSwitchState(selectedElement) && (
            <CustomSelect
              label="Состояние"
              onChange={(value) => updateElement(selectedElement.id, { state: value as ElementState })}
              options={[
                { label: 'Отключен', value: selectedElement.closedState === 'off' ? 'on' : 'off' },
                { label: 'Включен', value: selectedElement.closedState ?? 'on' },
              ]}
              value={getElementState(selectedElement)}
            />
          )}

          {selectedElement.kind === 'voltage_bus' && (
            <>
              <label>
                Длина шины
                <input
                  min="120"
                  onChange={(event) => updateElement(selectedElement.id, { width: Number(event.target.value) })}
                  step="10"
                  type="number"
                  value={selectedElement.width ?? elementSize.voltage_bus.width}
                />
              </label>
              <CustomSelect
                label="Тип шины"
                onChange={(value) => {
                  const busColor = value as VoltageBusColor
                  updateElement(selectedElement.id, {
                    busColor,
                    label: busColorMap[busColor].label,
                  })
                }}
                options={[
                  { label: 'Напряжение +600В', value: 'purple' },
                  { label: 'Подача', value: 'positiveRed' },
                  { label: 'Резерв', value: 'positiveGreen' },
                  { label: 'Обратная линия', value: 'negativeBlue' },
                ]}
                value={selectedElement.busColor ?? 'purple'}
              />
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
          <CustomSelect
            label="Цвет линии"
            onChange={(value) => updateSelectedLine({ stroke: value })}
            options={[
              { label: 'Черная', value: '#111827' },
              { label: 'Шина напряжения', value: '#8000ff' },
              { label: 'Красная +0.6 кВ', value: '#c93f3f' },
              { label: 'Зеленая +0.6 кВ', value: '#16a34a' },
              { label: 'Синяя -0.6 кВ', value: '#0000ff' },
            ]}
            value={selectedLine.stroke}
          />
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
        Схема из макета
      </button>
      {previousDocument ? <button className="constructor-secondary-button" type="button" onClick={() => { applySchemeDocument(previousDocument, 'Предыдущая схема восстановлена'); setPreviousDocument(null) }}>Отменить замену</button> : null}
    </div>
  )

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
            <CustomSelect className="constructor-station-select" label="Тяговая подстанция" ariaLabel="Подстанция конструктора" value={String(substationNumber)} onChange={(value) => selectSubstation(Number(value))}
              options={Array.from({ length: 8 }, (_, index) => ({ label: `ТП №${index + 1}`, value: String(index + 1) }))} />
            <p>Графический редактор однолинейных схем на базе элементов из schema_1.svg</p>
          </div>
        </div>
      )}

      <div className={`constructor-shell ${isToolbarHidden ? 'constructor-shell--toolbar-hidden' : ''}`}>
        {!isToolbarHidden && (
        <aside className="constructor-toolbar" aria-label="Панель элементов">
          <div className="constructor-toolbar__header">
            <div>
              <p className="constructor-toolbar__eyebrow">Элементы SVG</p>
              <h2>Палитра схемы</h2>
            </div>
            <button
              aria-label="Скрыть палитру схемы"
              className="constructor-toolbar__hide"
              onClick={() => setIsToolbarHidden(true)}
              title="Скрыть палитру"
              type="button"
            >
              <PanelLeftClose aria-hidden="true" size={17} />
            </button>
          </div>

          <div className="constructor-palette-tabs" role="tablist" aria-label="Категории палитры">
            {paletteCategories.map((category) => (
              <button
                aria-selected={activePaletteTab === category.id}
                className={`constructor-palette-tab ${
                  activePaletteTab === category.id ? 'constructor-palette-tab--active' : ''
                }`}
                key={category.id}
                onClick={() => setActivePaletteTab(category.id as PaletteTab)}
                role="tab"
                type="button"
              >
                {category.label}
              </button>
            ))}
          </div>

          <div className="constructor-tool-list">
            {activePaletteCategory.tools.map((tool) => {
              const Icon = tool.icon
              const isActive = placementTool?.type === 'element' && placementTool.kind === tool.kind

              return (
                <button
                  className={`constructor-tool ${isActive ? 'constructor-tool--active' : ''}`}
                  key={tool.kind}
                  onClick={() => startElementPlacement(tool.kind)}
                  type="button"
                >
                  <span className="constructor-tool__icon">
                    <Icon aria-hidden="true" size={18} />
                  </span>
                  <span>
                    <strong>{tool.label}</strong>
                    <small>{tool.description}</small>
                  </span>
                  <MousePointer2 aria-hidden="true" size={17} />
                </button>
              )
            })}
          </div>
        </aside>
        )}

        <section className="constructor-canvas-card" aria-label="Холст конструктора">
          {isToolbarHidden && (
            <button
              className="constructor-toolbar-restore"
              onClick={() => setIsToolbarHidden(false)}
              type="button"
            >
              <PanelLeftOpen aria-hidden="true" size={16} />
              Палитра
            </button>
          )}
          <div className="constructor-canvas-card__header">
            <div>
              <strong>Редактор схемы</strong>
              <span>
                {placementTool
                  ? 'Кликните по рабочей области, чтобы поставить выбранный элемент.'
                  : schemeMessage}
              </span>
            </div>
            <div className="constructor-canvas-controls">
              <span>{elements.length} элементов · {lines.length} линий · {Math.round(canvasZoom * 100)}%</span>
              <input
                accept="application/json"
                className="constructor-import-input"
                onChange={(event) => void importScheme(event.target.files?.[0])}
                ref={importInputRef}
                type="file"
              />
              <button
                aria-label="Сохранить схему"
                className="constructor-icon-button"
                onClick={saveScheme}
                title="Сохранить локально"
                type="button"
              >
                <Save aria-hidden="true" size={18} />
              </button>
              <button
                aria-label="Импортировать схему"
                className="constructor-icon-button"
                onClick={() => importInputRef.current?.click()}
                title="Импорт JSON"
                type="button"
              >
                <Upload aria-hidden="true" size={18} />
              </button>
              <button
                aria-label="Экспортировать схему"
                className="constructor-icon-button"
                onClick={exportScheme}
                title="Экспорт JSON"
                type="button"
              >
                <Download aria-hidden="true" size={18} />
              </button>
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

          {!isTopToolsHidden && (
            <div className="constructor-top-tools" aria-label="Основные элементы устройства">
              {topTools.map((tool) => {
                const Icon = tool.icon
                const isActive = placementTool?.type === 'element' && placementTool.kind === tool.kind
                const label = topToolShortLabels[tool.kind] ?? tool.label

                return (
                  <button
                    className={`constructor-top-tool ${isActive ? 'constructor-top-tool--active' : ''}`}
                    key={tool.kind}
                    onClick={() => startElementPlacement(tool.kind)}
                    type="button"
                  >
                    <Icon aria-hidden="true" size={16} />
                    <span>{label}</span>
                  </button>
                )
              })}
              <button
                className={`constructor-top-tool ${
                  placementTool?.type === 'line' && !placementTool.withBend ? 'constructor-top-tool--active' : ''
                }`}
                onClick={() => startLinePlacement(true)}
                type="button"
              >
                <ArrowRight aria-hidden="true" size={16} />
                <span>Линия</span>
              </button>
              <button
                aria-label="Скрыть верхнюю панель элементов"
                className="constructor-top-tools__hide"
                onClick={() => setIsTopToolsHidden(true)}
                title="Скрыть панель"
                type="button"
              >
                <Minimize2 aria-hidden="true" size={16} />
              </button>
            </div>
          )}
          {isTopToolsHidden && (
            <button
              className="constructor-top-tools-restore"
              onClick={() => setIsTopToolsHidden(false)}
              type="button"
            >
              <PanelLeftOpen aria-hidden="true" size={16} />
              Основные элементы
            </button>
          )}

          <div className="constructor-canvas-workspace">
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

              {liveScheme.lines.map((line) => {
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

              {liveScheme.elements.map((element) => (
                <g
                  className="constructor-node"
                  key={element.id}
                  onPointerDown={(event) => handleElementPointerDown(event, element)}
                  transform={`translate(${element.x} ${element.y}) rotate(${element.rotation}) scale(${element.scale})`}
                >
                  {renderElement(element, selected?.type === 'element' && selected.id === element.id)}
                  {selected?.type === 'element' && selected.id === element.id && element.kind === 'voltage_bus' && (
                    <>
                      <circle
                        className="constructor-resize-handle constructor-resize-handle--horizontal"
                        cx={-getElementSize(element).width / 2}
                        cy="4"
                        onPointerDown={(event) => handleVoltageBusResizePointerDown(event, element, 'left')}
                        r="7"
                      />
                      <circle
                        className="constructor-resize-handle constructor-resize-handle--horizontal"
                        cx={getElementSize(element).width / 2}
                        cy="4"
                        onPointerDown={(event) => handleVoltageBusResizePointerDown(event, element, 'right')}
                        r="7"
                      />
                    </>
                  )}
                </g>
              ))}
              {placementPreviewElement && (
                <g
                  className="constructor-placement-preview"
                  transform={`translate(${placementPreviewElement.x} ${placementPreviewElement.y}) rotate(${placementPreviewElement.rotation}) scale(${placementPreviewElement.scale})`}
                >
                  {renderElement(placementPreviewElement, false)}
                </g>
              )}
              {placementTool?.type === 'line' && placementPoint && (
                <g className="constructor-placement-preview">
                  <polyline
                    fill="none"
                    markerEnd={placementTool.hasArrow ? 'url(#constructor-arrow)' : undefined}
                    points={
                      placementTool.withBend
                        ? `${placementPoint.x},${placementPoint.y} ${placementPoint.x + 120},${placementPoint.y} ${placementPoint.x + 120},${placementPoint.y - 90}`
                        : `${placementPoint.x},${placementPoint.y} ${placementPoint.x + 180},${placementPoint.y}`
                    }
                    stroke={placementTool.hasArrow ? '#2563eb' : '#111827'}
                    strokeLinecap="butt"
                    strokeLinejoin="round"
                    strokeWidth="3"
                  />
                </g>
              )}
            </svg>

            {!isPropertiesHidden && propertiesPanel}
            {isPropertiesHidden && (
              <button
                className="constructor-properties-restore"
                onClick={() => setIsPropertiesHidden(false)}
                type="button"
              >
                <Move aria-hidden="true" size={16} />
                Свойства
              </button>
            )}
          </div>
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
