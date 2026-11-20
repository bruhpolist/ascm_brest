import { createPortal } from 'react-dom'
import { useSchemeCamera } from '../model/use-scheme-camera'
import { SchemeEventLog } from './scheme-event-log'
import { SchemeTools } from './scheme-tools'
import { SchemeSwitchDialog } from './scheme-switch-dialog'
import { applySchemeSwitch, getSwitchPlan, type SchemeSwitchRequest } from '../../../shared/lib/scheme-controls'
import { CustomSelect } from '../../../shared/ui/custom-select'
import { useSchemeFonts } from '../../../shared/lib/use-scheme-fonts'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { SchemeCanvas } from './scheme-canvas'
import { getSchemeFrame } from '../model/scheme-bounds'
import { SchemeSectionPage } from './scheme-section-page'
import { getAvailableSchemeNumbers, getDefaultScheme, hasDefaultScheme, isSwitchClosed, isSchemeDocument, prepareSchemeDocument, readStoredScheme, stationSchemeKey, type ConstructorSchemeDocument } from '../../../shared/ui/scheme-elements'
import { useRef, useState, useEffect, useLayoutEffect, type PointerEvent as ReactPointerEvent } from 'react'
import { Clock3, List, Maximize, Minimize, Minus, Plus, RotateCcw } from 'lucide-react'

const CONSTRUCTOR_STORAGE_KEY = 'ascm:constructor:scheme:v1'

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

export function SchemesPage() {
  const location = useLocation()
  return <SchemesWorkspace key={location.pathname + location.search} />
}

function SchemesWorkspace() {
  useSchemeFonts()
  const navigate = useNavigate()
  const params = useParams()
  const [search] = useSearchParams()
  const [availableStations] = useState(getAvailableSchemeNumbers)
  const parsedStation = Number(params.station ?? search.get('tp') ?? 1)
  const initialStation = availableStations.includes(parsedStation) || params.sectionId ? parsedStation : availableStations[0] ?? 1
  const [isFullscreen, setFullscreen] = useState(!params.sectionId && search.get('view') === 'fullscreen')
  const nativeFullscreen = useRef(Boolean(window.document.fullscreenElement))
  const viewportRef = useRef<HTMLDivElement>(null)
  const camera = useSchemeCamera(viewportRef, isFullscreen)
  const schemeZoom = camera.view.zoom
  const schemePanOffset = { x: camera.view.x, y: camera.view.y }
  const [viewportSize, setViewportSize] = useState({ width: 1200, height: 700 })
  useLayoutEffect(() => {
    const element = viewportRef.current
    if (!element) return
    const observer = new ResizeObserver(() => setViewportSize({ width: element.clientWidth, height: element.clientHeight }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [isFullscreen])
  const [substationNumber, setSubstationNumber] = useState(initialStation)
  const [pendingSwitch, setPendingSwitch] = useState<SchemeSwitchRequest | null>(null)
  const eventStorageKey = `ascm:scheme-events:tp-${initialStation}:v1`
  const [localEvents, setLocalEvents] = useState<typeof eventLogRows>(() => {
    try {
      const rows: unknown = JSON.parse(localStorage.getItem(eventStorageKey) ?? '[]')
      return Array.isArray(rows) ? rows.filter(row => row && ['time', 'date', 'node', 'message', 'operator', 'auto'].every(key => typeof row[key] === 'string')).slice(0, 100) : []
    } catch { return [] }
  })
  const stationEvents = [...localEvents, ...eventLogRows.toReversed().map(row => ({ ...row, node: row.node.replace(/ТП №\d+/, `ТП №${substationNumber}`) }))]
  const latestEvent = stationEvents[0]

  const [isEventLogOpen, setEventLogOpen] = useState(false)
  const [importedScheme, setImportedScheme] = useState<ConstructorSchemeDocument | null>(() => readStoredScheme(stationSchemeKey(initialStation)) ?? getDefaultScheme(initialStation))
  const [previousScheme, setPreviousScheme] = useState<ConstructorSchemeDocument | null>(null)
  const [schemeImportMessage, setSchemeImportMessage] = useState('')
  const [isSchemePanning, setSchemePanning] = useState(false)
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const panStateRef = useRef<{
    offsetX: number
    offsetY: number
    startX: number
    startY: number
  } | null>(null)

  function applyScheme(rawDocument: unknown, successMessage: string) {
    if (!isSchemeDocument(rawDocument)) {
      setSchemeImportMessage('Файл не похож на экспорт конструктора')
      return
    }

    setSubstationNumber(rawDocument.substationNumber ?? substationNumber)
    const prepared = prepareSchemeDocument(rawDocument)
    setImportedScheme(prepared)
    localStorage.setItem(stationSchemeKey(prepared.substationNumber ?? substationNumber), JSON.stringify(prepared))
    setSchemeImportMessage(successMessage)
    if (prepared.substationNumber && prepared.substationNumber !== substationNumber) navigate(`/schemes?tp=${prepared.substationNumber}`)
    camera.reset()
  }

  function selectSubstation(number: number) {
    setSubstationNumber(number)
    const saved = readStoredScheme(stationSchemeKey(number)) ?? getDefaultScheme(number)
    setImportedScheme(saved && isSchemeDocument(saved) ? saved : null)
    setSchemeImportMessage('')
    camera.reset()
    navigate(`/schemes?tp=${number}${isFullscreen ? '&view=fullscreen' : ''}`)
  }
  function updateDocument(next: ConstructorSchemeDocument) {
    setImportedScheme(next)
    localStorage.setItem(stationSchemeKey(substationNumber), JSON.stringify(next))
    localStorage.setItem(CONSTRUCTOR_STORAGE_KEY, JSON.stringify(next))
  }
  function requestSwitch(request: SchemeSwitchRequest) {
    if (importedScheme && getSwitchPlan(importedScheme, request)) setPendingSwitch(request)
  }
  function requestDeviceAction(elementId: string) {
    const device = importedScheme?.elements.find((element) => element.id === elementId)
    const section = importedScheme?.sections?.find((section) => section.elementIds.includes(elementId))
    if (device && section) requestSwitch({ sectionId: section.id, elementId, closed: !isSwitchClosed(device) })
  }
  function confirmSwitch() {
    const plan = importedScheme && pendingSwitch ? getSwitchPlan(importedScheme, pendingSwitch) : null
    if (importedScheme && pendingSwitch && plan) {
      updateDocument(applySchemeSwitch(importedScheme, pendingSwitch))
      const now = new Date()
      const event = {
        time: now.toLocaleTimeString('ru-RU', { timeZone: 'Europe/Minsk', hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        date: now.toLocaleDateString('ru-RU', { timeZone: 'Europe/Minsk' }),
        node: `ТП №${substationNumber}`,
        message: `${pendingSwitch.closed ? 'Включено' : 'Отключено'}: ${plan.names.join(', ')}. Переключение подтверждено оператором.`,
        operator: '+', auto: '-',
      }
      const next = [event, ...localEvents].slice(0, 100)
      setLocalEvents(next)
      try { localStorage.setItem(eventStorageKey, JSON.stringify(next)) } catch { /* Event remains visible for this session. */ }
    }
    setPendingSwitch(null)
  }
  function updateSchemeZoom(multiplier: number) { camera.zoomBy(multiplier) }
  function resetSchemeView() { camera.reset() }
  function exitFullscreen() {
    setFullscreen(false)
    camera.reset()
    if (window.document.fullscreenElement) void window.document.exitFullscreen().catch(() => {})
    if (search.get('view') === 'fullscreen') navigate(`/schemes?tp=${substationNumber}`, { replace: true })
  }
  function enterFullscreen() {
    setFullscreen(true)
    camera.reset()
    if (window.document.documentElement.requestFullscreen) {
      void window.document.documentElement.requestFullscreen().then(() => { nativeFullscreen.current = true }).catch(() => { nativeFullscreen.current = false })
    }
  }
  useEffect(() => {
    if (!isFullscreen) return
    const previous = window.document.body.style.overflow
    window.document.body.style.overflow = 'hidden'
    const root = window.document.getElementById('root')
    const wasInert = root?.inert ?? false
    if (root) root.inert = true
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || pendingSwitch || isEventLogOpen || window.document.querySelector('.floating-menu')) return
      setFullscreen(false)
      if (window.document.fullscreenElement) void window.document.exitFullscreen().catch(() => {})
    }
    const changed = () => { if (!window.document.fullscreenElement && nativeFullscreen.current) setFullscreen(false) }
    window.document.addEventListener('keydown', key)
    window.document.addEventListener('fullscreenchange', changed)
    return () => {
      if (root) root.inert = wasInert
      window.document.body.style.overflow = previous
      window.document.removeEventListener('keydown', key)
      window.document.removeEventListener('fullscreenchange', changed)
    }
  }, [isFullscreen, pendingSwitch, isEventLogOpen])

  useEffect(() => {
    if (!isFullscreen) return
    const frame = requestAnimationFrame(() => window.document.getElementById('scheme-fullscreen-toggle')?.focus())
    return () => cancelAnimationFrame(frame)
  }, [isFullscreen])

  useEffect(() => () => {
    const next = window.location.hash
    if (nativeFullscreen.current && window.document.fullscreenElement && !(next.startsWith('#/schemes?') && next.includes('view=fullscreen'))) void window.document.exitFullscreen().catch(() => {})
  }, [])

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
    camera.panTo(schemePanOffset.x, schemePanOffset.y)
    setSchemePanning(true)
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  function handleSchemePanMove(event: ReactPointerEvent<HTMLDivElement>) {
    const panState = panStateRef.current

    if (!panState) {
      return
    }

    camera.panTo(panState.offsetX + event.clientX - panState.startX, panState.offsetY + event.clientY - panState.startY)
  }

  function stopSchemePan(event?: ReactPointerEvent<HTMLDivElement>) {
    if (event?.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    panStateRef.current = null
    setSchemePanning(false)
  }

  function importSavedConstructorScheme() {
    const legacy = readStoredScheme(CONSTRUCTOR_STORAGE_KEY)
    const savedScheme = readStoredScheme(stationSchemeKey(substationNumber)) ?? (legacy && (legacy.substationNumber ?? 1) === substationNumber ? legacy : null)

    if (!savedScheme) {
      setSchemeImportMessage('В конструкторе пока нет сохранённой схемы')
      return
    }

    try {
      applyScheme(savedScheme, 'Загружена схема из конструктора')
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

  const switchDialog = importedScheme && pendingSwitch ? <SchemeSwitchDialog document={importedScheme} request={pendingSwitch} onCancel={() => setPendingSwitch(null)} onConfirm={confirmSwitch} /> : null

  if (params.sectionId) {
    const section = importedScheme?.sections?.find((item) => item.id === params.sectionId)
    const back = () => navigate(`/schemes?tp=${substationNumber}`)
    return importedScheme && section ? <><SchemeSectionPage document={importedScheme} section={section} onBack={back} onUpdate={updateDocument} onRequestSwitch={requestSwitch} />{switchDialog}</> : <section className="scheme-detail"><h1>Участок схемы не найден</h1><button className="schemes-select-button" onClick={back} type="button">Вернуться к общей схеме</button></section>
  }

  const workspace = (
    <section className={`schemes-page${isFullscreen ? ' schemes-page--fullscreen' : ''}`}>
      {switchDialog}
      <header className="schemes-overview-header">
          <div className="schemes-overview-header__identity"><span className="schemes-overview-header__eyebrow">Мнемосхема</span><CustomSelect className="scheme-station-select" label="Выбор тяговой подстанции" ariaLabel="Выбор тяговой подстанции" hideLabel value={String(substationNumber)} onChange={(value) => selectSubstation(Number(value))}
            options={availableStations.map(number => ({ label: `ТП №${number}`, value: String(number) }))} /></div>
        <div className="scheme-latest-event" aria-label="Последнее событие текущей схемы">
          <Clock3 size={18} aria-hidden="true" />
          <div><div className="scheme-latest-event__meta"><strong>Последнее событие</strong><span>{latestEvent.node}</span><time>{latestEvent.date} · {latestEvent.time}</time>{!localEvents.length ? <span>Демо</span> : null}</div><p>{latestEvent.message}</p></div>
        </div>
          <div className="schemes-overview-header__tools">
            <button className="schemes-select-button" type="button" onClick={() => setEventLogOpen(true)}><List size={17} aria-hidden="true" />Журнал событий</button>
            <button id="scheme-fullscreen-toggle" className="schemes-select-button scheme-tools__trigger" aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'Полноэкранный режим'} title={isFullscreen ? 'Выйти из полноэкранного режима (Esc)' : 'Полноэкранный режим'} type="button" onClick={isFullscreen ? exitFullscreen : enterFullscreen}>{isFullscreen ? <Minimize size={18} aria-hidden="true" /> : <Maximize size={18} aria-hidden="true" />}</button>
            <input className="sr-only" aria-label="Файл схемы JSON" accept="application/json" onChange={(event) => void importSchemeFile(event.target.files?.[0])} ref={importInputRef} type="file" tabIndex={-1} />
            <SchemeTools onConstructor={importSavedConstructorScheme} onImport={() => importInputRef.current?.click()}
              onTemplate={hasDefaultScheme(substationNumber) ? () => {
                const source = getDefaultScheme(substationNumber)!
                setPreviousScheme(importedScheme)
                if (importedScheme) localStorage.setItem(`${stationSchemeKey(substationNumber)}:previous`, JSON.stringify(importedScheme))
                updateDocument(source)
                setSchemeImportMessage('Загружена схема из макета')
              } : undefined}
              onUndo={previousScheme ? () => { updateDocument(previousScheme); setPreviousScheme(null); setSchemeImportMessage('Предыдущая схема восстановлена') } : undefined} />
          </div>

      </header>

      <div className="schemes-canvas">
        <div className="schemes-canvas__head">
          <h1>{importedScheme?.name ?? `Тяговая подстанция №${substationNumber}`}</h1>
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
        {importedScheme?.sections?.length ? <p className="scheme-overview-hint">Наведите на участок и нажмите, чтобы открыть детальную схему. На общей схеме можно переключать только заземления.</p> : null}
        {importedScheme?.sections?.length ? <div className="scheme-flow-legend" aria-label="Цвета линий"><span><i style={{ background: '#c93f3f' }} />Рабочая шина +600 В</span><span><i style={{ background: '#16a34a' }} />Запасная шина</span><span><i style={{ background: '#111827' }} />Нет питания</span><span><i style={{ background: '#0000ff' }} />−600 В</span></div> : null}
        <div
          ref={viewportRef}
          data-camera-zoom={schemeZoom}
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
              <SchemeCanvas document={importedScheme} zoom={schemeZoom * Math.min(1, viewportSize.width / getSchemeFrame(importedScheme).width, viewportSize.height / getSchemeFrame(importedScheme).height)} directControlIds={importedScheme.elements.filter((element) => element.kind === 'grounding').map((element) => element.id)} onDeviceAction={requestDeviceAction} onOpenSection={(section) => { if (isFullscreen) exitFullscreen(); navigate(`/schemes/${substationNumber}/${section.id}`) }} />
            ) : (
              <p className="p-8 text-gray-500">Схема ТП №{substationNumber} пока не добавлена. Импортируйте её из конструктора или JSON-файла.</p>
            )}
          </div>
        </div>
      </div>

      {isEventLogOpen ? <SchemeEventLog station={substationNumber} rows={stationEvents} onClose={() => setEventLogOpen(false)} /> : null}
    </section>
  )
  return isFullscreen ? createPortal(workspace, window.document.body) : workspace
}
