import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { ChevronDown, FileUp, Minus, Plus, RotateCcw, Save } from 'lucide-react'
import tp1SchemaUrl from '../../../assets/figma/schemes/tp-1-schema.svg'
import { Modal } from '../../../shared/ui/modal'

type ConstructorSchemeDocument = {
  elements: Array<{
    busColor?: 'purple' | 'positiveRed' | 'positiveGreen' | 'negativeBlue'
    height?: number
    id: string
    kind: string
    label: string
    rotation: number
    scale: number
    state?: 'on' | 'off'
    textOffsetX?: number
    textOffsetY?: number
    textFontSize?: number
    width?: number
    x: number
    y: number
  }>
  lines: Array<{
    hasArrow: boolean
    id: string
    label: string
    points: Array<{ x: number; y: number }>
    stroke: string
  }>
  name: string
}

const CONSTRUCTOR_STORAGE_KEY = 'ascm:constructor:scheme:v1'
const busColorMap: Record<string, string> = {
  negativeBlue: '#0000ff',
  positiveGreen: '#16a34a',
  positiveRed: '#c93f3f',
  purple: '#8000ff',
}

const defaultElementSizes: Record<string, { height: number; width: number }> = {
  bus_separator: { height: 56, width: 56 },
  cathode_separator: { height: 56, width: 56 },
  double_y_indicator: { height: 22, width: 22 },
  fider_name: { height: 46, width: 160 },
  fider_switch: { height: 56, width: 56 },
  green_text: { height: 42, width: 96 },
  grounding: { height: 56, width: 56 },
  oil_switch: { height: 56, width: 56 },
  pzsh: { height: 56, width: 56 },
  rectifier: { height: 56, width: 56 },
  section_name: { height: 46, width: 120 },
  section_separator: { height: 52, width: 52 },
  shsn_label: { height: 31, width: 44 },
  transistor: { height: 28, width: 20 },
  voltage_bus: { height: 34, width: 780 },
}

const historyRows = [
  {
    time: '09:41',
    date: '08.02.2026',
    node: 'ТП №1',
    message: 'Команда АСУ. Отключить МВ 1',
    operator: '+',
    auto: '-',
  },
]

const eventLogRows = [
  {
    time: '09:41',
    date: '08.02.2026',
    node: 'ТП №1',
    message: 'Команда АСУ. Отключить масляный выключатель МВ 1',
    operator: '+',
    auto: '-',
  },
  {
    time: '10:00',
    date: '08.02.2026',
    node: 'ТП №1',
    message: 'Команда АСУ. Проверка готовности автоматики',
    operator: '-',
    auto: '+',
  },
  {
    time: '10:30',
    date: '08.02.2026',
    node: 'ТП №1',
    message: 'Напряжение на шине восстановлено до нормы',
    operator: '+',
    auto: '-',
  },
  {
    time: '11:00',
    date: '08.02.2026',
    node: 'МВ 2',
    message: 'Масляный выключатель МВ 2 переведен в резерв',
    operator: '+',
    auto: '-',
  },
  {
    time: '11:30',
    date: '08.02.2026',
    node: 'ТП №1',
    message: 'Обновлены параметры контроля напряжения',
    operator: '-',
    auto: '-',
  },
  {
    time: '12:00',
    date: '08.02.2026',
    node: 'Шина +600В',
    message: 'Напряжение на запасной шине стабилизировано',
    operator: '+',
    auto: '+',
  },
  {
    time: '12:30',
    date: '08.02.2026',
    node: 'ПЗШ',
    message: 'Переключатель запасной шины вернулся в норму',
    operator: '-',
    auto: '-',
  },
  {
    time: '12:45',
    date: '08.02.2026',
    node: 'ТП №1',
    message: 'Подстанция переведена в дежурный режим',
    operator: '-',
    auto: '+',
  },
  {
    time: '13:10',
    date: '08.02.2026',
    node: 'МВ 1',
    message: 'Плановый осмотр масляного выключателя завершен',
    operator: '+',
    auto: '-',
  },
  {
    time: '13:30',
    date: '08.02.2026',
    node: 'ТП №1',
    message: 'Контрольное включение подстанции выполнено успешно',
    operator: '+',
    auto: '+',
  },
  {
    time: '14:00',
    date: '08.02.2026',
    node: 'ДН-1',
    message: 'Датчик напряжения № 1 передает данные штатно',
    operator: '-',
    auto: '+',
  },
  {
    time: '14:20',
    date: '08.02.2026',
    node: 'ТП №1',
    message: 'Журнал событий синхронизирован с сервером',
    operator: '-',
    auto: '-',
  },
]

function isConstructorSchemeDocument(value: unknown): value is ConstructorSchemeDocument {
  if (!value || typeof value !== 'object') {
    return false
  }

  const document = value as ConstructorSchemeDocument

  return (
    typeof document.name === 'string'
    && Array.isArray(document.elements)
    && Array.isArray(document.lines)
    && document.elements.every((element) => (
      typeof element.id === 'string'
      && typeof element.kind === 'string'
      && typeof element.label === 'string'
      && typeof element.x === 'number'
      && typeof element.y === 'number'
    ))
    && document.lines.every((line) => (
      typeof line.id === 'string'
      && Array.isArray(line.points)
      && line.points.length >= 2
      && line.points.every((point) => typeof point.x === 'number' && typeof point.y === 'number')
    ))
  )
}

function getElementSize(element: ConstructorSchemeDocument['elements'][number]) {
  const defaultSize = defaultElementSizes[element.kind] ?? { height: 46, width: 120 }

  return {
    height: element.height ?? defaultSize.height,
    width: element.width ?? defaultSize.width,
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

function renderFittedBoxText(label: string, width: number, height: number, className = 'schemes-imported-label', maxFontSize = 10) {
  const fittedText = getFittedTextLines(label, width, height, maxFontSize)
  const startY = -((fittedText.lines.length - 1) * fittedText.lineHeight) / 2 + fittedText.fontSize / 3

  return (
    <text className={className} fontSize={fittedText.fontSize} textAnchor="middle" x="0" y={startY}>
      {fittedText.lines.map((line, index) => (
        <tspan key={`${line}-${index}`} x="0" dy={index === 0 ? 0 : fittedText.lineHeight}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

function getTextOffset(element: ConstructorSchemeDocument['elements'][number], fallbackX: number, fallbackY: number) {
  return {
    x: element.textOffsetX ?? fallbackX,
    y: element.textOffsetY ?? fallbackY,
  }
}

function getElementState(element: ConstructorSchemeDocument['elements'][number]) {
  return element.state ?? 'off'
}

function renderLineSwitchIcon(state: 'on' | 'off') {
  return state === 'on' ? (
    <rect fill="#ffffff" height="3" rx="1.5" width="16" x="-8" y="-1.5" />
  ) : (
    <rect fill="#ffffff" height="16" rx="1.5" width="3" x="-1.5" y="-8" />
  )
}

function renderSeparatorIcon(state: 'on' | 'off') {
  return (
    <>
      <circle cx="0" cy="-10" fill="#ffffff" r="4" />
      <circle cx="0" cy="10" fill="#ffffff" r="4" />
      <path d={state === 'on' ? 'M0 -10L8 10' : 'M0 -10L0 10'} fill="none" stroke="#ffffff" strokeLinecap="round" strokeWidth="3" />
    </>
  )
}

function renderGroundingIcon(state: 'on' | 'off') {
  return (
    <>
      <circle cx={state === 'on' ? -5 : 0} cy="-8" fill="#ffffff" r="4" />
      <circle cx={state === 'on' ? 5 : 0} cy="10" fill="#ffffff" r="4" />
      <path d={state === 'on' ? 'M-5 -8L5 10' : 'M0 -8L0 10'} fill="none" stroke="#ffffff" strokeLinecap="round" strokeWidth="3" />
    </>
  )
}

function renderTransformerIcon() {
  return (
    <>
      <path d="M0 -16V16" stroke="#ffffff" strokeLinecap="round" strokeWidth="3" />
      <path d="M-13 3H13" stroke="#ffffff" strokeLinecap="round" strokeWidth="3" />
      <path d="M0 3L-8 -7H8L0 3Z" fill="#ffffff" />
      <path d="M0 3L-8 13H8L0 3Z" fill="#ffffff" />
    </>
  )
}

function renderStatefulTile({
  children,
  cornerRadius = 12,
  element,
  offTone = 'red',
}: {
  children: ReactNode
  cornerRadius?: number
  element: ConstructorSchemeDocument['elements'][number]
  offTone?: 'gray' | 'red' | 'yellow'
}) {
  const state = getElementState(element)
  const tone = state === 'on' ? 'green' : offTone
  const tones = {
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

function renderImportedElement(element: ConstructorSchemeDocument['elements'][number]) {
  const size = getElementSize(element)
  const halfWidth = size.width / 2
  const halfHeight = size.height / 2

  if (element.kind === 'oil_switch') {
    return renderStatefulTile({ children: renderLineSwitchIcon(getElementState(element)), element })
  }

  if (element.kind === 'fider_switch') {
    return renderStatefulTile({ children: renderLineSwitchIcon(getElementState(element)), cornerRadius: 24, element })
  }

  if (element.kind === 'bus_separator') {
    const textOffset = getTextOffset(element, -54, -28)

    return (
      <>
        <text className="schemes-imported-label" x={textOffset.x} y={textOffset.y}>{element.label}</text>
        {renderStatefulTile({ children: renderSeparatorIcon(getElementState(element)), element })}
      </>
    )
  }

  if (element.kind === 'cathode_separator') {
    const textOffset = getTextOffset(element, -54, -28)

    return (
      <>
        <text className="schemes-imported-label" x={textOffset.x} y={textOffset.y}>{element.label}</text>
        {renderStatefulTile({ children: renderSeparatorIcon('off'), cornerRadius: 24, element })}
      </>
    )
  }

  if (element.kind === 'section_separator') {
    return <rect fill="#c93f3f" height="44" stroke="#64748b" strokeWidth="4" transform="rotate(-90)" width="44" x="-22" y="-22" />
  }

  if (element.kind === 'grounding') {
    const textOffset = getTextOffset(element, 22, 4)
    const state = getElementState(element)

    return (
      <>
        <g style={{ filter: `drop-shadow(0 4px 8px ${state === 'on' ? 'rgba(52,199,89,0.45)' : 'rgba(255,225,0,0.45)'})` }}>
          <path d="M0 -28L22 -18L28 5L13 24L-13 24L-28 5L-22 -18Z" fill={state === 'on' ? '#34c759' : '#ffe100'} />
          {renderGroundingIcon(state)}
        </g>
        <text className="schemes-imported-label schemes-imported-label--small" x={textOffset.x} y={textOffset.y}>{element.label}</text>
      </>
    )
  }

  if (element.kind === 'transistor') {
    return (
      <>
        <rect fill="#f8fafc" height="24" stroke="#8000ff" strokeWidth="3" width="14" x="-7" y="-12" />
        <line stroke="#8000ff" strokeLinecap="round" strokeWidth="3" x1="0" x2="0" y1="-13.5" y2="15" />
      </>
    )
  }

  if (element.kind === 'rectifier') {
    const textOffset = getTextOffset(element, 54, 8)

    return (
      <>
        {renderStatefulTile({ children: renderTransformerIcon(), element })}
        <text className="schemes-imported-label schemes-imported-label--small" x={textOffset.x} y={textOffset.y}>{element.label}</text>
      </>
    )
  }

  if (element.kind === 'pzsh') {
    const textOffset = getTextOffset(element, -54, -28)

    return (
      <>
        <text className="schemes-imported-label" x={textOffset.x} y={textOffset.y}>{element.label}</text>
        {renderStatefulTile({ children: renderSeparatorIcon(getElementState(element)), cornerRadius: 24, element, offTone: 'gray' })}
      </>
    )
  }

  if (element.kind === 'double_y_indicator') {
    return (
      <g transform="translate(-663 -373)">
        <text fill="#000000" fontFamily="Open Sans" fontSize="10" letterSpacing="0em" transform="translate(666 380) rotate(-180)">
          <tspan x="0.202148" y="10.8794">Y</tspan>
        </text>
        <circle cx="663" cy="373" fill="none" r="9.5" stroke="#8000ff" transform="rotate(-180 663 373)" />
      </g>
    )
  }

  if (element.kind === 'shsn_label') {
    return (
      <>
        <rect fill="#ff8000" height="31" rx="3.5" stroke="#000000" width="44" x="-22" y="-15.5" />
        <text className="schemes-imported-label schemes-imported-label--small" textAnchor="middle" x="0" y="4">{element.label}</text>
      </>
    )
  }

  if (element.kind === 'section_name' || element.kind === 'fider_name') {
    return (
      <>
        <rect fill="#ffffff" height={size.height} rx="3.5" stroke="#000000" width={size.width} x={-halfWidth} y={-halfHeight} />
        {renderFittedBoxText(element.label, size.width, size.height, 'schemes-imported-label schemes-imported-label--tiny', element.textFontSize ?? 10)}
      </>
    )
  }

  if (element.kind === 'green_text') {
    return (
      <>
        <rect fill="#d1fff0" height={size.height} rx="3.5" stroke="#439944" width={size.width} x={-halfWidth} y={-halfHeight} />
        {renderFittedBoxText(element.label, size.width, size.height, 'schemes-imported-label schemes-imported-label--small schemes-imported-label--green', element.textFontSize ?? 12)}
      </>
    )
  }

  const textOffset = getTextOffset(element, -halfWidth, -18)
  const busColor = busColorMap[element.busColor ?? 'purple'] ?? '#8000ff'

  return (
    <>
      <text className="schemes-imported-label" fill={busColor} x={textOffset.x} y={textOffset.y}>{element.label}</text>
      <rect fill={busColor} height="24" rx="8" width={size.width} x={-halfWidth} y="-8" />
    </>
  )
}

function getSchemeFrame(document: ConstructorSchemeDocument) {
  const elementBounds = document.elements.flatMap((element) => {
    const size = getElementSize(element)
    const scale = element.scale || 1
    const width = size.width * scale
    const height = size.height * scale

    return [
      { x: element.x - width / 2 - 30, y: element.y - height / 2 - 30 },
      { x: element.x + width / 2 + 30, y: element.y + height / 2 + 30 },
    ]
  })
  const lineBounds = document.lines.flatMap((line) => line.points)
  const points = [...elementBounds, ...lineBounds]

  if (points.length === 0) {
    return {
      height: 920,
      viewBox: '0 0 1600 920',
      width: 1600,
      x: 0,
      y: 0,
    }
  }

  const minX = Math.min(...points.map((point) => point.x)) - 120
  const minY = Math.min(...points.map((point) => point.y)) - 55
  const maxX = Math.max(...points.map((point) => point.x)) + 120
  const maxY = Math.max(...points.map((point) => point.y)) + 120
  const width = Math.max(1600, maxX - minX)
  const height = Math.max(920, maxY - minY)

  return {
    height,
    viewBox: `${minX} ${minY} ${width} ${height}`,
    width,
    x: minX,
    y: minY,
  }
}

function ConstructorSchemePreview({ document, zoom }: { document: ConstructorSchemeDocument; zoom: number }) {
  const frame = getSchemeFrame(document)

  return (
    <svg
      aria-label={document.name}
      className="schemes-imported-svg"
      role="img"
      style={{
        height: `${Math.round(frame.height * zoom)}px`,
        width: `${Math.round(frame.width * zoom)}px`,
      }}
      viewBox={frame.viewBox}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <marker id="schemes-import-arrow" markerHeight="10" markerWidth="10" orient="auto" refX="8" refY="5" viewBox="0 0 10 10">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#2563eb" />
        </marker>
      </defs>
      <rect fill="#f8fafc" height={frame.height} width={frame.width} x={frame.x} y={frame.y} />
      {document.lines.map((line) => (
        <polyline
          fill="none"
          key={line.id}
          markerEnd={line.hasArrow ? 'url(#schemes-import-arrow)' : undefined}
          points={line.points.map((point) => `${point.x},${point.y}`).join(' ')}
          stroke={line.stroke || '#2563eb'}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
        />
      ))}
      {document.elements.map((element) => (
        <g
          className="schemes-imported-node"
          key={element.id}
          transform={`translate(${element.x} ${element.y}) rotate(${element.rotation || 0}) scale(${element.scale || 1})`}
        >
          {renderImportedElement(element)}
        </g>
      ))}
    </svg>
  )
}

export function SchemesPage() {
  const [isEventLogOpen, setEventLogOpen] = useState(false)
  const [importedScheme, setImportedScheme] = useState<ConstructorSchemeDocument | null>(null)
  const [schemeImportMessage, setSchemeImportMessage] = useState('')
  const [schemeZoom, setSchemeZoom] = useState(1)
  const [schemePanOffset, setSchemePanOffset] = useState({ x: 0, y: 0 })
  const [isSchemePanning, setSchemePanning] = useState(false)
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const panStateRef = useRef<{
    offsetX: number
    offsetY: number
    startX: number
    startY: number
  } | null>(null)

  function applyScheme(rawDocument: unknown, successMessage: string) {
    if (!isConstructorSchemeDocument(rawDocument)) {
      setSchemeImportMessage('Файл не похож на экспорт конструктора')
      return
    }

    setImportedScheme(rawDocument)
    setSchemeImportMessage(successMessage)
    setSchemeZoom(1)
    setSchemePanOffset({ x: 0, y: 0 })
  }

  function updateSchemeZoom(multiplier: number) {
    setSchemeZoom((current) => Math.min(2.2, Math.max(0.55, Number((current * multiplier).toFixed(2)))))
  }

  function resetSchemeView() {
    setSchemeZoom(1)
    setSchemePanOffset({ x: 0, y: 0 })
  }

  function handleSchemePanStart(event: ReactPointerEvent<HTMLDivElement>) {
    if (!importedScheme || event.button !== 0) {
      return
    }

    panStateRef.current = {
      offsetX: schemePanOffset.x,
      offsetY: schemePanOffset.y,
      startX: event.clientX,
      startY: event.clientY,
    }
    setSchemePanning(true)
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  function handleSchemePanMove(event: ReactPointerEvent<HTMLDivElement>) {
    const panState = panStateRef.current

    if (!panState) {
      return
    }

    setSchemePanOffset({
      x: panState.offsetX + event.clientX - panState.startX,
      y: panState.offsetY + event.clientY - panState.startY,
    })
  }

  function stopSchemePan(event?: ReactPointerEvent<HTMLDivElement>) {
    if (event?.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    panStateRef.current = null
    setSchemePanning(false)
  }

  function importSavedConstructorScheme() {
    const savedScheme = localStorage.getItem(CONSTRUCTOR_STORAGE_KEY)

    if (!savedScheme) {
      setSchemeImportMessage('В конструкторе пока нет сохранённой схемы')
      return
    }

    try {
      applyScheme(JSON.parse(savedScheme) as unknown, 'Загружена схема из конструктора')
    } catch {
      setSchemeImportMessage('Не удалось прочитать локально сохранённую схему')
    }
  }

  async function importSchemeFile(file: File | undefined) {
    if (!file) {
      return
    }

    try {
      applyScheme(JSON.parse(await file.text()) as unknown, `Импортировано: ${file.name}`)
    } catch {
      setSchemeImportMessage('Не удалось импортировать JSON-файл схемы')
    } finally {
      if (importInputRef.current) {
        importInputRef.current.value = ''
      }
    }
  }

  return (
    <section className="schemes-page">
      <div className="schemes-subheader">
        <button className="schemes-select-button" type="button">
          <span>Выбор ТП</span>
          <ChevronDown aria-hidden="true" size={16} strokeWidth={2} />
        </button>

        <div className="schemes-history-table" aria-label="Последнее событие схемы">
          <div className="schemes-history-table__row schemes-history-table__row--head">
            <span>Время</span>
            <span>Дата</span>
            <span>Узел</span>
            <span>Сообщение</span>
            <span>О</span>
            <span>А</span>
          </div>
          {historyRows.map((row) => (
            <div className="schemes-history-table__row" key={`${row.date}-${row.time}-${row.node}`}>
              <span>{row.time}</span>
              <span>{row.date}</span>
              <span>{row.node}</span>
              <span>{row.message}</span>
              <span>{row.operator}</span>
              <span>{row.auto}</span>
            </div>
          ))}
        </div>

        <button className="schemes-select-button" type="button" onClick={() => setEventLogOpen(true)}>
          Журнал событий
        </button>
        <div className="schemes-import-actions">
          <input
            accept="application/json"
            onChange={(event) => void importSchemeFile(event.target.files?.[0])}
            ref={importInputRef}
            type="file"
          />
          <button className="schemes-select-button schemes-select-button--primary" onClick={importSavedConstructorScheme} type="button">
            <Save aria-hidden="true" size={16} />
            Из конструктора
          </button>
          <button className="schemes-select-button" onClick={() => importInputRef.current?.click()} type="button">
            <FileUp aria-hidden="true" size={16} />
            Импорт JSON
          </button>
        </div>
      </div>

      <div className="schemes-canvas">
        <div className="schemes-canvas__head">
          <h1>{importedScheme?.name ?? 'Тяговая подстанция №1'}</h1>
          {importedScheme ? (
            <div className="schemes-zoom-controls" aria-label="Масштаб схемы">
              <button aria-label="Отдалить схему" onClick={() => updateSchemeZoom(0.85)} type="button">
                <Minus aria-hidden="true" size={16} />
              </button>
              <button className="schemes-zoom-controls__value" onClick={resetSchemeView} type="button">
                {Math.round(schemeZoom * 100)}%
              </button>
              <button aria-label="Приблизить схему" onClick={() => updateSchemeZoom(1.18)} type="button">
                <Plus aria-hidden="true" size={16} />
              </button>
              <button aria-label="Сбросить масштаб и позицию" onClick={resetSchemeView} type="button">
                <RotateCcw aria-hidden="true" size={16} />
              </button>
            </div>
          ) : null}
        </div>
        {schemeImportMessage ? <p className="schemes-import-message">{schemeImportMessage}</p> : null}
        <div
          className={[
            'schemes-canvas__viewport',
            importedScheme ? 'schemes-canvas__viewport--pannable' : '',
            isSchemePanning ? 'schemes-canvas__viewport--panning' : '',
          ].filter(Boolean).join(' ')}
          onPointerCancel={stopSchemePan}
          onPointerDown={handleSchemePanStart}
          onPointerLeave={stopSchemePan}
          onPointerMove={handleSchemePanMove}
          onPointerUp={stopSchemePan}
        >
          <div
            className={importedScheme ? 'schemes-schema-frame schemes-schema-frame--imported' : 'schemes-schema-frame'}
            style={importedScheme ? { transform: `translate(${schemePanOffset.x}px, ${schemePanOffset.y}px)` } : undefined}
          >
            {importedScheme ? (
              <ConstructorSchemePreview document={importedScheme} zoom={schemeZoom} />
            ) : (
              <img alt="Схема тяговой подстанции №1" src={tp1SchemaUrl} />
            )}
          </div>
        </div>
      </div>

      <Modal
        className="schemes-event-log-modal"
        isOpen={isEventLogOpen}
        title="Журнал событий"
        onClose={() => setEventLogOpen(false)}
      >
        <div className="schemes-event-log" aria-label="Журнал событий тяговой подстанции">
          <div className="schemes-event-log__table">
            <div className="schemes-event-log__row schemes-event-log__row--head">
              <span>Время</span>
              <span>Дата</span>
              <span>Узел</span>
              <span>Сообщение</span>
              <span>О</span>
              <span>А</span>
            </div>
            {eventLogRows.map((row) => (
              <div className="schemes-event-log__row" key={`${row.date}-${row.time}-${row.node}-${row.message}`}>
                <span>{row.time}</span>
                <span>{row.date}</span>
                <span>{row.node}</span>
                <span>{row.message}</span>
                <span>{row.operator}</span>
                <span>{row.auto}</span>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </section>
  )
}
