import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  GripVertical,
  LayoutTemplate,
  Plus,
  Redo2,
  Save,
  Search,
  Settings2,
  Trash2,
  Undo2,
} from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { PageContainer } from '../../../shared/ui/page-container'
import {
  getAnalyticsSettings,
  updateAnalyticsSettings,
} from '../api/analytics-settings'
import { analyticsConstructorWidgetGroups } from '../model/analytics-constants'
import {
  analyticsIndustryLabels,
  analyticsPresetSettings,
  defaultAnalyticsSettings,
  getAnalyticsWidget,
  restoreOriginalAnalyticsLayout,
  type AnalyticsIndustry,
  type AnalyticsModuleSettings,
  type AnalyticsPageConfig,
  type AnalyticsWidgetId,
  type AnalyticsWidgetLayout,
} from '../model/analytics-config'
import {
  moveWidget,
  exactWidgetHeight,
  nearestWidgetWidth,
  widgetHeightPixels,
  widgetHeights,
  widgetLayout,
  widgetWidths,
} from '../model/builder-layout'
import {
  statisticsTabs,
  type StatisticsTabId,
} from '../widgets/statistics-dashboard/model/statistics-data'
import { renderAnalyticsConfiguredWidget } from '../widgets/statistics-dashboard/ui/analytics-configured-page'
import { StatisticsDashboard } from '../widgets/statistics-dashboard/ui/statistics-dashboard'
import {
  AnalyticsWidgetGrid,
  AnalyticsWidgetSurface,
} from './analytics-widget-grid'
import './analytics-builder.css'

type Mode = 'settings' | 'editor' | 'preview'
type Pane = 'pages' | 'catalog' | 'block'
type History = {
  current: AnalyticsModuleSettings
  past: AnalyticsModuleSettings[]
  future: AnalyticsModuleSettings[]
}
type Drop = { id: AnalyticsWidgetId; after: boolean }
const tabs = statisticsTabs.filter((tab) => tab.id !== 'transport')
const widthLabels = {
  3: 'Четверть',
  4: 'Треть',
  6: 'Половина',
  8: 'Две трети',
  12: 'Вся ширина',
}
const blockCount = (count: number) =>
  new Intl.NumberFormat('ru-RU').format(count) +
  ' ' +
  (count % 10 === 1 && count % 100 !== 11
    ? 'блок'
    : count % 10 >= 2 &&
        count % 10 <= 4 &&
        (count % 100 < 12 || count % 100 > 14)
      ? 'блока'
      : 'блоков')

function IconButton({
  label,
  children,
  ...props
}: { label: string; children: ReactNode } & Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
>) {
  return (
    <button
      type="button"
      className="ab-icon"
      title={label}
      aria-label={label}
      {...props}
    >
      {children}
    </button>
  )
}

export function AnalyticsAdminPage() {
  const [history, setHistory] = useState<History>({
    current: defaultAnalyticsSettings,
    past: [],
    future: [],
  })
  const settings = history.current
  const [mode, setMode] = useState<Mode>('settings')
  const [pane, setPane] = useState<Pane>('pages')
  const [pageId, setPageId] = useState(
    defaultAnalyticsSettings.pages[0]?.id ?? '',
  )
  const [selected, setSelected] = useState<AnalyticsWidgetId | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [baseline, setBaseline] = useState('')
  const [drag, setDrag] = useState<AnalyticsWidgetId | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const [resizing, setResizing] = useState<{
    id: AnalyticsWidgetId
    height: number
    width: number
  } | null>(null)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const gestureCleanup = useRef<(() => void) | null>(null)
  const industryConfigs = useRef({ ...analyticsPresetSettings })
  const page =
    settings.pages.find((entry) => entry.id === pageId) ?? settings.pages[0]
  const selectedId =
    selected && page?.widgetIds.includes(selected) ? selected : null
  const selectedLayout = selectedId
    ? widgetLayout(selectedId, page.widgetLayouts?.[selectedId])
    : null
  const dirty = Boolean(baseline) && JSON.stringify(settings) !== baseline

  useEffect(() => {
    let active = true
    getAnalyticsSettings()
      .then((saved) => {
        if (!active) return
        setHistory({ current: saved, past: [], future: [] })
        setBaseline(JSON.stringify(saved))
        setPageId(saved.pages[0]?.id ?? '')
        industryConfigs.current[saved.industry] = saved
      })
      .catch(() => {
        if (active)
          setLoadError(
            'Не удалось загрузить настройки. Обновите страницу перед редактированием.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      gestureCleanup.current?.()
    }
  }, [])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    if (mode !== 'editor' || !workspaceRef.current) return
    const workspace = workspaceRef.current
    const resize = () => {
      const top = workspace.getBoundingClientRect().top
      workspace.style.setProperty(
        '--workspace-height',
        `${Math.max(180, window.innerHeight - Math.max(72, top) - 24)}px`,
      )
    }
    resize()
    const observer = new ResizeObserver(resize)
    const root = workspace.closest('.ab')
    for (const element of root?.querySelectorAll('.ab-header, .ab-topbar') ??
      [])
      observer.observe(element)
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [mode])

  function change(
    update: (value: AnalyticsModuleSettings) => AnalyticsModuleSettings,
  ) {
    setHistory((current) => {
      const next = update(current.current)
      if (JSON.stringify(next) === JSON.stringify(current.current))
        return current
      return {
        current: next,
        past: [...current.past.slice(-39), current.current],
        future: [],
      }
    })
    setStatus('')
  }
  function editPage(
    update: (value: AnalyticsPageConfig) => AnalyticsPageConfig,
  ) {
    change((current) => ({
      ...current,
      layoutMode: 'custom',
      pages: current.pages.map((entry) =>
        entry.id === page.id ? update(entry) : entry,
      ),
    }))
  }
  function updateLayout(id: AnalyticsWidgetId, patch: AnalyticsWidgetLayout) {
    editPage((current) => ({
      ...current,
      widgetLayouts: {
        ...current.widgetLayouts,
        [id]: { ...widgetLayout(id, current.widgetLayouts?.[id]), ...patch },
      },
    }))
  }
  function selectPage(id: string) {
    gestureCleanup.current?.()
    setPageId(id)
    setSelected(null)
    setDrag(null)
    setDrop(null)
    setResizing(null)
  }
  function addPage(copy = false) {
    if (settings.pages.length >= 12) return
    const id = `analytics-page-${crypto.randomUUID()}`
    const next: AnalyticsPageConfig = copy
      ? {
          ...structuredClone(page),
          id,
          title: `${page.title} — копия`.slice(0, 120),
        }
      : {
          id,
          title: 'Новая страница',
          tabId: settings.visibleTabs[0] ?? 'overview',
          widgetIds: ['summary-current-load'],
        }
    change((current) => ({ ...current, pages: [...current.pages, next] }))
    selectPage(id)
    setPane('pages')
  }
  function removePage() {
    if (
      settings.pages.length <= 1 ||
      !window.confirm(
        `Удалить страницу «${page.title}»? Изменение можно отменить до сохранения.`,
      )
    )
      return
    change((current) => ({
      ...current,
      pages: current.pages.filter((entry) => entry.id !== page.id),
    }))
    selectPage(settings.pages.find((entry) => entry.id !== page.id)!.id)
  }
  function addBlock(id: AnalyticsWidgetId) {
    editPage((current) => ({
      ...current,
      widgetIds: Array.from(new Set([...current.widgetIds, id])),
    }))
    setSelected(id)
    requestAnimationFrame(() => {
      const card = workspaceRef.current?.querySelector<HTMLElement>(
        `[data-widget-id="${id}"]`,
      )
      const scroll = card?.closest('.ab-canvas-scroll')
      if (card && scroll)
        scroll.scrollTop +=
          card.getBoundingClientRect().top -
          scroll.getBoundingClientRect().top -
          16
    })
  }
  function removeBlock(id: AnalyticsWidgetId) {
    if (page.widgetIds.length <= 1) return
    editPage((current) => {
      const layouts = { ...current.widgetLayouts }
      delete layouts[id]
      return {
        ...current,
        widgetIds: current.widgetIds.filter((entry) => entry !== id),
        widgetLayouts: layouts,
      }
    })
    setSelected(null)
  }
  function moveBlock(id: AnalyticsWidgetId, direction: -1 | 1) {
    const target = page.widgetIds[page.widgetIds.indexOf(id) + direction]
    if (target)
      editPage((current) => ({
        ...current,
        widgetIds: moveWidget(current.widgetIds, id, target, direction === 1),
      }))
  }
  function undo(redo = false) {
    setHistory((current) => {
      const source = redo ? current.future : current.past
      const next = source.at(-1)
      if (!next) return current
      return redo
        ? {
            current: next,
            past: [...current.past, current.current],
            future: source.slice(0, -1),
          }
        : {
            current: next,
            past: source.slice(0, -1),
            future: [...current.future, current.current],
          }
    })
    setStatus('')
  }
  async function save() {
    setSaving(true)
    setStatus('')
    try {
      const saved = await updateAnalyticsSettings(settings)
      setHistory({ current: saved, past: [], future: [] })
      setBaseline(JSON.stringify(saved))
      setStatus('Изменения сохранены')
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : 'Не удалось сохранить. Повторите попытку.',
      )
    } finally {
      setSaving(false)
    }
  }
  function startResize(
    event: PointerEvent<HTMLButtonElement>,
    id: AnalyticsWidgetId,
    axis: 'width' | 'height' | 'both',
  ) {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    gestureCleanup.current?.()
    const card = event.currentTarget.closest('.ab-card')!
    const surface = card.querySelector('.analytics-widget-surface')!
    const grid = card.closest('.analytics-widget-grid')!
    const layout = widgetLayout(id, page.widgetLayouts?.[id])
    const startHeight = surface.getBoundingClientRect().height
    const startX = event.clientX,
      startY = event.clientY
    const columnPitch = (grid.getBoundingClientRect().width + 16) / 12
    let nextHeight = startHeight,
      nextWidth = layout.width
    setSelected(id)
    const move = (point: globalThis.PointerEvent) => {
      nextHeight =
        axis === 'width'
          ? startHeight
          : exactWidgetHeight(startHeight + point.clientY - startY)
      nextWidth =
        axis === 'height'
          ? layout.width
          : nearestWidgetWidth(
              layout.width + (point.clientX - startX) / columnPitch,
            )
      setResizing({ id, height: nextHeight, width: nextWidth })
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', escape)
      document.body.classList.remove('ab-is-resizing')
      gestureCleanup.current = null
    }
    const cancel = () => {
      cleanup()
      setResizing(null)
    }
    const escape = (key: KeyboardEvent) => {
      if (key.key === 'Escape') cancel()
    }
    const end = () => {
      cleanup()
      setResizing(null)
      updateLayout(id, {
        ...(axis !== 'height' ? { width: nextWidth } : {}),
        ...(axis !== 'width' ? { heightPx: nextHeight } : {}),
      })
    }
    gestureCleanup.current = cancel
    document.body.classList.add('ab-is-resizing')
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end, { once: true })
    window.addEventListener('pointercancel', cancel, { once: true })
    window.addEventListener('keydown', escape)
  }
  function acceptDrop(event: DragEvent, target: AnalyticsWidgetId) {
    event.preventDefault()
    event.stopPropagation()
    if (drag && drag !== target)
      editPage((current) => ({
        ...current,
        widgetIds: moveWidget(
          [
            ...current.widgetIds,
            ...(!current.widgetIds.includes(drag) ? [drag] : []),
          ],
          drag,
          target,
          drop?.after,
        ),
      }))
    setDrag(null)
    setDrop(null)
  }

  const visibleGroups = analyticsConstructorWidgetGroups
    .filter((group) => category === 'all' || category === group.id)
    .map((group) => ({
      ...group,
      widgets: group.widgets.filter((widget) =>
        `${widget.title} ${widget.description}`
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
      ),
    }))
    .filter((group) => group.widgets.length)

  const settingsContent = (
    <div className="ab-settings">
      <section className="ab-setting-section">
        <div>
          <h2>Отраслевая сборка</h2>
          <p>Определяет начальный набор страниц и показателей.</p>
        </div>
        <div className="ab-industry-options">
          {(Object.keys(analyticsPresetSettings) as AnalyticsIndustry[]).map(
            (industry) => (
              <button
                type="button"
                key={industry}
                aria-pressed={settings.industry === industry}
                onClick={() => {
                  industryConfigs.current[settings.industry] = settings
                  change(() => ({
                    ...industryConfigs.current[industry],
                    updatedAt: settings.updatedAt,
                  }))
                  selectPage(
                    industryConfigs.current[industry].pages[0]?.id ?? '',
                  )
                }}
              >
                <span>
                  <strong>{analyticsIndustryLabels[industry]}</strong>
                  <small>
                    {industry === 'energy'
                      ? 'Нагрузка, оборудование и риски'
                      : 'Показатели водоснабжения и оборудования'}
                  </small>
                </span>
                {settings.industry === industry && <Check size={18} />}
              </button>
            ),
          )}
        </div>
      </section>
      <section className="ab-setting-section">
        <div>
          <h2>Разделы аналитики</h2>
          <p>Выберите разделы, доступные в аналитическом дашборде.</p>
        </div>
        <div className="ab-section-options">
          {tabs.map((tab) => (
            <label key={tab.id}>
              <input
                type="checkbox"
                checked={settings.visibleTabs.includes(tab.id)}
                onChange={(event) => {
                  const checked = event.currentTarget.checked
                  change((current) => ({
                    ...current,
                    visibleTabs: checked
                      ? [...current.visibleTabs, tab.id]
                      : current.visibleTabs.length > 1
                        ? current.visibleTabs.filter((id) => id !== tab.id)
                        : current.visibleTabs,
                  }))
                }}
              />
              <span>{tab.label}</span>
            </label>
          ))}
        </div>
      </section>
      <section className="ab-setting-section">
        <div>
          <h2>Страницы дашборда</h2>
          <p>Каждая страница имеет свой набор блоков и раскладку.</p>
          <button
            type="button"
            className="ab-button"
            disabled={settings.pages.length >= 12}
            onClick={() => addPage()}
          >
            <Plus size={16} />
            Добавить страницу
          </button>
        </div>
        <div className="ab-page-list">
          {settings.pages.map((entry) => (
            <button
              type="button"
              key={entry.id}
              onClick={() => {
                selectPage(entry.id)
                setMode('editor')
              }}
            >
              <span>
                <strong>{entry.title}</strong>
                <small>
                  {tabs.find((tab) => tab.id === entry.tabId)?.label} ·{' '}
                  {blockCount(entry.widgetIds.length)}
                </small>
              </span>
              <span>Редактировать</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )

  return (
    <PageContainer className="analytics-builder-container">
      <section className="ab" aria-label="Настройки аналитики">
        <header className="ab-header">
          <div>
            <h1>Настройки аналитики</h1>
            <p>Страницы и показатели ExtBel Analytics</p>
          </div>
          <div className="ab-save">
            <button
              type="button"
              className="ab-button"
              disabled={loading || saving || Boolean(loadError)}
              onClick={() => {
                if (
                  window.confirm(
                    'Вернуть исходный вид аналитики до конструктора? Данные и сохранённые страницы останутся. Нажмите «Сохранить», чтобы применить.',
                  )
                ) {
                  change(restoreOriginalAnalyticsLayout)
                  setMode('preview')
                }
              }}
            >
              Вернуть исходный вид
            </button>
            <span aria-live="polite">
              {status ||
                (dirty
                  ? 'Есть несохранённые изменения'
                  : loading
                    ? 'Загрузка…'
                    : 'Изменений нет')}
            </span>
            <button
              type="button"
              className="ab-button ab-button--primary"
              disabled={
                loading ||
                Boolean(loadError) ||
                saving ||
                !dirty ||
                Boolean(resizing)
              }
              onClick={save}
            >
              <Save size={16} />
              {saving ? 'Сохранение…' : 'Сохранить'}
            </button>
          </div>
        </header>
        <div className="ab-topbar">
          <nav aria-label="Режим настройки">
            {(
              [
                ['settings', 'Настройки', Settings2],
                ['editor', 'Конструктор', LayoutTemplate],
                ['preview', 'Предпросмотр', Eye],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                type="button"
                key={id}
                aria-current={mode === id ? 'page' : undefined}
                onClick={() => {
                  gestureCleanup.current?.()
                  setMode(id)
                }}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>
          <div className="ab-history">
            <IconButton
              label="Отменить изменение"
              disabled={!history.past.length || saving || Boolean(resizing)}
              onClick={() => undo()}
            >
              <Undo2 size={17} />
            </IconButton>
            <IconButton
              label="Повторить изменение"
              disabled={!history.future.length || saving || Boolean(resizing)}
              onClick={() => undo(true)}
            >
              <Redo2 size={17} />
            </IconButton>
          </div>
        </div>
        <div className="ab-content" inert={saving} aria-busy={saving}>
          {loading ? (
            <p className="ab-message" role="status">
              Загрузка настроек аналитики…
            </p>
          ) : loadError ? (
            <div className="ab-message ab-message--error" role="alert">
              {loadError}
              <button
                className="ab-button"
                type="button"
                onClick={() => window.location.reload()}
              >
                Повторить загрузку
              </button>
            </div>
          ) : mode === 'settings' ? (
            settingsContent
          ) : mode === 'preview' ? (
            <section className="ab-preview">
              <header className="ab-preview-header">
                {settings.layoutMode !== 'classic' ? (
                  <label>
                    Страница
                    <select
                      value={page.id}
                      onChange={(event) => selectPage(event.target.value)}
                    >
                      {settings.pages.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.title}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <p>
                  {settings.layoutMode === 'classic'
                    ? 'Исходные страницы аналитики до конструктора. Примените кнопкой «Сохранить».'
                    : 'Предпросмотр текущих изменений до сохранения'}
                </p>
                <button
                  className="ab-button"
                  type="button"
                  onClick={() => setMode('editor')}
                >
                  Вернуться в конструктор
                </button>
              </header>
              {settings.layoutMode === 'classic' ? (
                <StatisticsDashboard visibleTabs={settings.visibleTabs} />
              ) : (
                <>
                  <h2>{page.title}</h2>
                  <AnalyticsWidgetGrid>
                    {page.widgetIds.map((id) => (
                      <div
                        className="analytics-widget-cell"
                        key={id}
                        style={
                          {
                            '--widget-width': widgetLayout(
                              id,
                              page.widgetLayouts?.[id],
                            ).width,
                          } as CSSProperties
                        }
                      >
                        <AnalyticsWidgetSurface
                          id={id}
                          layout={page.widgetLayouts?.[id]}
                        >
                          {renderAnalyticsConfiguredWidget(id)}
                        </AnalyticsWidgetSurface>
                      </div>
                    ))}
                  </AnalyticsWidgetGrid>
                </>
              )}
            </section>
          ) : (
            <div className="ab-workspace" ref={workspaceRef}>
              <aside
                className="ab-sidebar"
                aria-label="Инструменты конструктора"
              >
                <nav className="ab-pane-tabs" aria-label="Панели конструктора">
                  {(
                    [
                      ['pages', 'Страницы'],
                      ['catalog', 'Каталог'],
                      ['block', 'Блок'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      type="button"
                      key={id}
                      aria-pressed={pane === id}
                      onClick={() => setPane(id)}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                <div className="ab-sidebar-scroll">
                  {pane === 'pages' ? (
                    <>
                      <div className="ab-pane-heading">
                        <h2>Страницы</h2>
                        <IconButton
                          label="Добавить страницу"
                          disabled={settings.pages.length >= 12}
                          onClick={() => addPage()}
                        >
                          <Plus size={17} />
                        </IconButton>
                      </div>
                      <div className="ab-navigation">
                        {settings.pages.map((entry) => (
                          <button
                            type="button"
                            key={entry.id}
                            aria-current={
                              entry.id === page.id ? 'page' : undefined
                            }
                            onClick={() => selectPage(entry.id)}
                          >
                            <strong>{entry.title}</strong>
                            <small>{blockCount(entry.widgetIds.length)}</small>
                          </button>
                        ))}
                      </div>
                      <div className="ab-pane-section">
                        <h3>Свойства страницы</h3>
                        <label className="ab-field">
                          Название
                          <input
                            value={page.title}
                            maxLength={120}
                            onChange={(event) => {
                              const title = event.target.value
                              editPage((current) => ({ ...current, title }))
                            }}
                          />
                        </label>
                        <label className="ab-field">
                          Раздел
                          <select
                            value={page.tabId}
                            onChange={(event) => {
                              const tabId = event.target
                                .value as StatisticsTabId
                              change((current) => ({
                                ...current,
                                visibleTabs: Array.from(
                                  new Set([...current.visibleTabs, tabId]),
                                ),
                                pages: current.pages.map((entry) =>
                                  entry.id === page.id
                                    ? { ...entry, tabId }
                                    : entry,
                                ),
                              }))
                            }}
                          >
                            {tabs.map((tab) => (
                              <option value={tab.id} key={tab.id}>
                                {tab.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="ab-page-actions">
                          <button
                            type="button"
                            className="ab-button"
                            disabled={settings.pages.length >= 12}
                            onClick={() => addPage(true)}
                          >
                            <Copy size={15} />
                            Копировать
                          </button>
                          <IconButton
                            label="Удалить страницу"
                            disabled={settings.pages.length <= 1}
                            onClick={removePage}
                          >
                            <Trash2 size={16} />
                          </IconButton>
                        </div>
                      </div>
                    </>
                  ) : pane === 'catalog' ? (
                    <>
                      <div className="ab-pane-heading">
                        <h2>Каталог блоков</h2>
                      </div>
                      <label className="ab-search">
                        <Search size={16} />
                        <input
                          aria-label="Найти блок"
                          placeholder="Найти показатель или график"
                          value={query}
                          onChange={(event) => setQuery(event.target.value)}
                        />
                      </label>
                      <label className="ab-field">
                        Категория
                        <select
                          value={category}
                          onChange={(event) => setCategory(event.target.value)}
                        >
                          <option value="all">Все категории</option>
                          {analyticsConstructorWidgetGroups.map((group) => (
                            <option key={group.id} value={group.id}>
                              {group.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="ab-catalog">
                        {visibleGroups.map((group) => (
                          <section key={group.id}>
                            <h3>{group.title}</h3>
                            {group.widgets.map((widget) => {
                              const added = page.widgetIds.includes(widget.id)
                              return (
                                <button
                                  type="button"
                                  key={widget.id}
                                  disabled={added}
                                  draggable={!added}
                                  onDragStart={(event) => {
                                    event.dataTransfer.setData(
                                      'text/plain',
                                      widget.id,
                                    )
                                    event.dataTransfer.effectAllowed = 'copy'
                                    setDrag(widget.id)
                                  }}
                                  onDragEnd={() => {
                                    setDrag(null)
                                    setDrop(null)
                                  }}
                                  onClick={() => addBlock(widget.id)}
                                >
                                  <span>
                                    <strong>{widget.title}</strong>
                                    <small>{widget.description}</small>
                                  </span>
                                  {added ? (
                                    <Check size={16} />
                                  ) : (
                                    <Plus size={16} />
                                  )}
                                </button>
                              )
                            })}
                          </section>
                        ))}
                        {!visibleGroups.length && (
                          <p className="ab-empty">
                            Блоки не найдены. Измените запрос или категорию.
                          </p>
                        )}
                      </div>
                    </>
                  ) : selectedId && selectedLayout ? (
                    <>
                      <div className="ab-pane-heading">
                        <h2>Настройки блока</h2>
                      </div>
                      <h3>{getAnalyticsWidget(selectedId)?.title}</h3>
                      <p className="ab-muted">
                        {getAnalyticsWidget(selectedId)?.description}
                      </p>
                      <label className="ab-field">
                        Ширина
                        <select
                          value={selectedLayout.width}
                          onChange={(event) =>
                            updateLayout(selectedId, {
                              width: Number(
                                event.target.value,
                              ) as AnalyticsWidgetLayout['width'],
                            })
                          }
                        >
                          {widgetWidths.map((width) => (
                            <option key={width} value={width}>
                              {widthLabels[width]} ·{' '}
                              {Math.round((width / 12) * 100)}%
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="ab-field">
                        Высота
                        <select
                          value={
                            selectedLayout.heightPx !== undefined
                              ? 'custom'
                              : selectedLayout.height
                          }
                          onChange={(event) =>
                            updateLayout(selectedId, {
                              heightPx: undefined,
                              height:
                                event.target.value === 'auto'
                                  ? 'auto'
                                  : (Number(
                                      event.target.value,
                                    ) as AnalyticsWidgetLayout['height']),
                            })
                          }
                        >
                          <option value="auto">По содержимому</option>
                          {selectedLayout.heightPx !== undefined && (
                            <option value="custom">
                              Точная: {selectedLayout.heightPx} px
                            </option>
                          )}
                          {widgetHeights.map((height) => (
                            <option key={height} value={height}>
                              {widgetHeightPixels(height)} px
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="ab-field">
                        Точная высота, px
                        <input
                          type="number"
                          min={80}
                          max={5000}
                          step={1}
                          key={`${selectedId}:${selectedLayout.heightPx ?? selectedLayout.height}`}
                          defaultValue={
                            selectedLayout.heightPx ??
                            (selectedLayout.height === 'auto'
                              ? ''
                              : widgetHeightPixels(selectedLayout.height))
                          }
                          placeholder="По содержимому"
                          onKeyDown={(event) => {
                            if (event.key === 'Enter')
                              event.currentTarget.blur()
                          }}
                          onBlur={(event) => {
                            if (event.target.value === '')
                              updateLayout(selectedId, {
                                height: 'auto',
                                heightPx: undefined,
                              })
                            else if (
                              Number.isFinite(event.target.valueAsNumber)
                            )
                              updateLayout(selectedId, {
                                heightPx: exactWidgetHeight(
                                  event.target.valueAsNumber,
                                ),
                              })
                          }}
                        />
                      </label>
                      <p className="ab-muted">
                        График заполняет высоту блока. У длинного списка
                        появляется внутренняя прокрутка. «По содержимому»
                        показывает раздел целиком.
                      </p>
                      <div className="ab-pane-section">
                        <h3>Порядок на странице</h3>
                        <div className="ab-page-actions">
                          <button
                            type="button"
                            className="ab-button"
                            disabled={page.widgetIds.indexOf(selectedId) === 0}
                            onClick={() => moveBlock(selectedId, -1)}
                          >
                            <ArrowUp size={15} />
                            Выше
                          </button>
                          <button
                            type="button"
                            className="ab-button"
                            disabled={page.widgetIds.at(-1) === selectedId}
                            onClick={() => moveBlock(selectedId, 1)}
                          >
                            <ArrowDown size={15} />
                            Ниже
                          </button>
                        </div>
                        <button
                          type="button"
                          className="ab-button ab-button--danger"
                          disabled={page.widgetIds.length <= 1}
                          onClick={() => removeBlock(selectedId)}
                        >
                          <Trash2 size={15} />
                          Удалить блок
                        </button>
                        {page.widgetIds.length <= 1 && (
                          <small>
                            На странице должен остаться хотя бы один блок.
                          </small>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="ab-empty">
                      <Settings2 size={24} />
                      <h2>Выберите блок</h2>
                      <p>
                        Нажмите «Настроить» на нужном блоке, чтобы изменить его
                        размеры и положение.
                      </p>
                    </div>
                  )}
                </div>
                <footer className="ab-sidebar-footer">
                  {blockCount(page.widgetIds.length)} на странице
                </footer>
              </aside>
              <section className="ab-canvas" aria-label="Холст конструктора">
                <header className="ab-canvas-header">
                  <div>
                    <h2>{page.title}</h2>
                    <p>{tabs.find((tab) => tab.id === page.tabId)?.label}</p>
                  </div>
                  <button
                    type="button"
                    className="ab-button"
                    onClick={() => setPane('catalog')}
                  >
                    <Plus size={16} />
                    Добавить блок
                  </button>
                </header>
                <div
                  className="ab-canvas-scroll"
                  onDragOver={(event) => {
                    if (drag) event.preventDefault()
                  }}
                  onDrop={(event) => {
                    event.preventDefault()
                    if (drag && !page.widgetIds.includes(drag)) addBlock(drag)
                    setDrag(null)
                    setDrop(null)
                  }}
                >
                  <div className="ab-canvas-note">
                    <GripVertical size={14} />
                    Перемещение — за заголовок. Размер — за нижний или правый
                    край.
                  </div>
                  <AnalyticsWidgetGrid>
                    {page.widgetIds.map((id, index) => {
                      const size = widgetLayout(id, page.widgetLayouts?.[id]),
                        widget = getAnalyticsWidget(id)
                      const live = resizing?.id === id ? resizing : null
                      return (
                        <div
                          key={id}
                          className="analytics-widget-cell"
                          style={
                            {
                              '--widget-width': live?.width ?? size.width,
                            } as CSSProperties
                          }
                        >
                          <article
                            className={`ab-card ${selectedId === id ? 'is-selected' : ''} ${drag === id ? 'is-dragging' : ''} ${drop?.id === id ? `is-drop-${drop.after ? 'after' : 'before'}` : ''}`}
                            data-widget-id={id}
                            onDragOver={(event) => {
                              if (!drag || drag === id) return
                              event.preventDefault()
                              event.stopPropagation()
                              const rect =
                                event.currentTarget.getBoundingClientRect()
                              setDrop({
                                id,
                                after:
                                  event.clientY > rect.top + rect.height / 2,
                              })
                            }}
                            onDrop={(event) => acceptDrop(event, id)}
                          >
                            <header className="ab-card-toolbar">
                              <span
                                className="ab-drag-title"
                                draggable
                                onDragStart={(event) => {
                                  event.dataTransfer.setData('text/plain', id)
                                  event.dataTransfer.effectAllowed = 'move'
                                  setDrag(id)
                                }}
                                onDragEnd={() => {
                                  setDrag(null)
                                  setDrop(null)
                                }}
                              >
                                <GripVertical size={16} />
                                <strong>{widget?.title}</strong>
                              </span>
                              <div className="ab-card-actions">
                                <IconButton
                                  label={`Переместить «${widget?.title}» выше`}
                                  disabled={index === 0}
                                  onClick={() => moveBlock(id, -1)}
                                >
                                  <ArrowUp size={14} />
                                </IconButton>
                                <IconButton
                                  label={`Переместить «${widget?.title}» ниже`}
                                  disabled={index === page.widgetIds.length - 1}
                                  onClick={() => moveBlock(id, 1)}
                                >
                                  <ArrowDown size={14} />
                                </IconButton>
                                <button
                                  type="button"
                                  className="ab-configure"
                                  aria-label={`Настроить «${widget?.title}»`}
                                  onClick={() => {
                                    setSelected(id)
                                    setPane('block')
                                  }}
                                >
                                  <Settings2 size={14} />
                                  Настроить
                                </button>
                              </div>
                            </header>
                            <AnalyticsWidgetSurface
                              id={id}
                              layout={page.widgetLayouts?.[id]}
                              previewHeight={live?.height}
                            >
                              {renderAnalyticsConfiguredWidget(id)}
                            </AnalyticsWidgetSurface>
                            <button
                              type="button"
                              tabIndex={-1}
                              className="ab-resize ab-resize--right"
                              aria-label="Растянуть блок по ширине"
                              onPointerDown={(event) =>
                                startResize(event, id, 'width')
                              }
                            />
                            <button
                              type="button"
                              tabIndex={-1}
                              className="ab-resize ab-resize--bottom"
                              aria-label="Растянуть блок по высоте"
                              onPointerDown={(event) =>
                                startResize(event, id, 'height')
                              }
                            />
                            <button
                              type="button"
                              tabIndex={-1}
                              className="ab-resize ab-resize--corner"
                              aria-label="Растянуть блок по ширине и высоте"
                              onPointerDown={(event) =>
                                startResize(event, id, 'both')
                              }
                            >
                              <span />
                            </button>
                            <footer className="ab-card-footer">
                              {Math.round(
                                ((live?.width ?? size.width) / 12) * 100,
                              )}
                              % ширины ·{' '}
                              {live
                                ? `${Math.round(live.height)} px`
                                : size.heightPx !== undefined
                                  ? `${size.heightPx} px`
                                  : size.height === 'auto'
                                    ? 'Высота по содержимому'
                                    : `${widgetHeightPixels(size.height)} px`}
                            </footer>
                          </article>
                        </div>
                      )
                    })}
                  </AnalyticsWidgetGrid>
                  <button
                    type="button"
                    className={`ab-add-zone ${drag ? 'is-drag-over' : ''}`}
                    onClick={() => setPane('catalog')}
                  >
                    <Plus size={18} />
                    Добавить блок из каталога
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </section>
    </PageContainer>
  )
}
