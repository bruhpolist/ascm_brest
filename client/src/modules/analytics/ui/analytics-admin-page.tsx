import { ArrowDown, ArrowUp, Eye, GripVertical, ListChecks, Maximize2, Rows3, Plus, Save, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { Fragment, type DragEvent, type PointerEvent, useEffect, useMemo, useState } from 'react'
import { PageContainer } from '../../../shared/ui/page-container'
import { statisticsTabs, type StatisticsTabId } from '../widgets/statistics-dashboard/model/statistics-data'
import {
  getAnalyticsConfiguredWidgetClassName,
  renderAnalyticsConfiguredWidget,
} from '../widgets/statistics-dashboard/ui/analytics-configured-page'
import { getAnalyticsSettings, updateAnalyticsSettings } from '../api/analytics-settings'
import { analyticsConstructorWidgetGroups, analyticsConstructorWidgets } from '../model/analytics-constants'
import {
  analyticsIndustryLabels,
  analyticsPresetSettings,
  defaultAnalyticsSettings,
  getAnalyticsWidget,
  type AnalyticsIndustry,
  type AnalyticsModuleSettings,
  type AnalyticsPageConfig,
  type AnalyticsWidgetId,
  type AnalyticsWidgetLayout,
  type AnalyticsWidgetWidth,
  type AnalyticsWidgetHeight,
} from '../model/analytics-config'

const industries = Object.keys(analyticsPresetSettings) as AnalyticsIndustry[]

type WidgetDropTarget = {
  pageId: string
  position: 'after' | 'before'
  widgetId: AnalyticsWidgetId
}

type DraggedWidget = {
  pageId: string
  source: 'page' | 'palette'
  widgetId: AnalyticsWidgetId
}

type AdminMode = 'structure' | 'preview'
type ResizeAxis = 'width' | 'height' | 'both'

function updatePageWidget(page: AnalyticsPageConfig, widgetId: AnalyticsWidgetId, checked: boolean): AnalyticsPageConfig {
  const widgetIds = checked
    ? Array.from(new Set([...page.widgetIds, widgetId]))
    : page.widgetIds.filter((id) => id !== widgetId)
  const { [widgetId]: _removedLayout, ...remainingLayouts } = page.widgetLayouts ?? {}

  return {
    ...page,
    widgetIds,
    widgetLayouts: checked ? page.widgetLayouts : remainingLayouts,
  }
}

const widgetWidthOptions: AnalyticsWidgetWidth[] = [3, 4, 6, 8, 12]
const widgetHeightOptions: AnalyticsWidgetHeight[] = [2, 3, 4, 5, 6, 8]

function getWidgetLayout(widgetId: AnalyticsWidgetId, layout?: AnalyticsWidgetLayout): Required<AnalyticsWidgetLayout> {
  const defaultLayout = getAnalyticsWidget(widgetId)?.defaultLayout

  return {
    height: layout?.height ?? defaultLayout?.height ?? 3,
    width: layout?.width ?? defaultLayout?.width ?? 6,
  }
}

function getNextOption<T>(options: T[], current: T) {
  const currentIndex = options.indexOf(current)
  return options[(currentIndex + 1) % options.length] ?? options[0]
}

function getNearestOption<T extends number>(options: T[], value: number) {
  return options.reduce((closest, option) => (
    Math.abs(option - value) < Math.abs(closest - value) ? option : closest
  ), options[0])
}

function getLayoutLabel(layout: Required<AnalyticsWidgetLayout>) {
  return `${Math.round((layout.width / 12) * 100)}% · ${layout.height}р`
}

const widgetResizeEdgeSize = 10

function isNoDragTarget(target: EventTarget | null) {
  return target instanceof HTMLElement
    && Boolean(target.closest('button, input, select, textarea, a, [data-no-widget-drag="true"]'))
}

export function AnalyticsAdminPage() {
  const [settings, setSettings] = useState<AnalyticsModuleSettings>(defaultAnalyticsSettings)
  const [industryConfigs, setIndustryConfigs] = useState<Record<AnalyticsIndustry, AnalyticsModuleSettings>>(analyticsPresetSettings)
  const [adminMode, setAdminMode] = useState<AdminMode>('structure')
  const [previewPageId, setPreviewPageId] = useState(defaultAnalyticsSettings.pages[0]?.id ?? '')
  const [activePaletteGroupId, setActivePaletteGroupId] = useState(
    defaultAnalyticsSettings.pages[0]?.tabId ?? analyticsConstructorWidgetGroups[0]?.id ?? '',
  )
  const [draggedWidget, setDraggedWidget] = useState<DraggedWidget | null>(null)
  const [dropTarget, setDropTarget] = useState<WidgetDropTarget | null>(null)
  const [saveStatus, setSaveStatus] = useState('')
  const [isSaving, setSaving] = useState(false)

  useEffect(() => {
    getAnalyticsSettings()
      .then((savedSettings) => {
        setSettings(savedSettings)
        setPreviewPageId(savedSettings.pages[0]?.id ?? '')
        setIndustryConfigs((current) => ({
          ...current,
          [savedSettings.industry]: savedSettings,
        }))
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!settings.pages.some((page) => page.id === previewPageId)) {
      setPreviewPageId(settings.pages[0]?.id ?? '')
    }
  }, [previewPageId, settings.pages])

  const enabledTabs = useMemo(() => new Set(settings.visibleTabs), [settings.visibleTabs])
  const previewPage = settings.pages.find((page) => page.id === previewPageId) ?? settings.pages[0]
  const activePaletteGroup =
    analyticsConstructorWidgetGroups.find((group) => group.id === activePaletteGroupId)
    ?? analyticsConstructorWidgetGroups.find((group) => group.id === previewPage?.tabId)
    ?? analyticsConstructorWidgetGroups[0]
  const activePaletteWidgets = activePaletteGroup?.widgets.filter((widget) => (
    previewPage ? !previewPage.widgetIds.includes(widget.id) : false
  )) ?? []

  useEffect(() => {
    if (!activePaletteGroupId || !analyticsConstructorWidgetGroups.some((group) => group.id === activePaletteGroupId)) {
      setActivePaletteGroupId(previewPage?.tabId ?? analyticsConstructorWidgetGroups[0]?.id ?? '')
    }
  }, [activePaletteGroupId, previewPage?.tabId])

  function applyIndustry(industry: AnalyticsIndustry) {
    const nextIndustryConfigs = {
      ...industryConfigs,
      [settings.industry]: settings,
    }

    setIndustryConfigs(nextIndustryConfigs)
    const nextSettings = {
      ...(nextIndustryConfigs[industry] ?? analyticsPresetSettings[industry]),
      industry,
      updatedAt: settings.updatedAt,
    }

    setSettings(nextSettings)
    setPreviewPageId(nextSettings.pages[0]?.id ?? '')
    setSaveStatus('')
  }

  function toggleTab(tabId: StatisticsTabId, checked: boolean) {
    setSettings((current) => ({
      ...current,
      visibleTabs: checked
        ? Array.from(new Set([...current.visibleTabs, tabId]))
        : current.visibleTabs.filter((id) => id !== tabId),
    }))
    setSaveStatus('')
  }

  function addPage() {
    const tabId = settings.visibleTabs[0] ?? 'overview'
    const pageNumber = settings.pages.length + 1
    const pageId = `analytics-page-${Date.now()}`

    setSettings((current) => ({
      ...current,
      pages: [
        ...current.pages,
        {
          id: pageId,
          tabId,
          title: `Страница ${pageNumber}`,
          widgetIds: ['summary-current-load'],
        },
      ],
      visibleTabs: Array.from(new Set([...current.visibleTabs, tabId])),
    }))
    setPreviewPageId(pageId)
    setSaveStatus('')
  }

  function removePage(pageId: string) {
    setSettings((current) => ({
      ...current,
      pages: current.pages.length > 1 ? current.pages.filter((page) => page.id !== pageId) : current.pages,
    }))
    setPreviewPageId((currentPageId) => {
      if (currentPageId !== pageId) return currentPageId
      return settings.pages.find((page) => page.id !== pageId)?.id ?? settings.pages[0]?.id ?? ''
    })
    setSaveStatus('')
  }

  function updatePage(pageId: string, patch: Partial<Pick<AnalyticsPageConfig, 'tabId' | 'title'>>) {
    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => (page.id === pageId ? { ...page, ...patch } : page)),
      visibleTabs: patch.tabId ? Array.from(new Set([...current.visibleTabs, patch.tabId])) : current.visibleTabs,
    }))
    setSaveStatus('')
  }

  function togglePageWidget(pageId: string, widgetId: AnalyticsWidgetId, checked: boolean) {
    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => (
        page.id === pageId ? updatePageWidget(page, widgetId, checked) : page
      )),
    }))
    setSaveStatus('')
  }

  function updatePageWidgetLayout(pageId: string, widgetId: AnalyticsWidgetId, patch: AnalyticsWidgetLayout) {
    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => {
        if (page.id !== pageId) return page
        const currentLayout = getWidgetLayout(widgetId, page.widgetLayouts?.[widgetId])

        return {
          ...page,
          widgetLayouts: {
            ...page.widgetLayouts,
            [widgetId]: {
              ...currentLayout,
              ...patch,
            },
          },
        }
      }),
    }))
    setSaveStatus('')
  }

  function cycleWidgetWidth(pageId: string, widgetId: AnalyticsWidgetId) {
    const page = settings.pages.find((item) => item.id === pageId)
    const layout = getWidgetLayout(widgetId, page?.widgetLayouts?.[widgetId])
    updatePageWidgetLayout(pageId, widgetId, { width: getNextOption(widgetWidthOptions, layout.width) })
  }

  function cycleWidgetHeight(pageId: string, widgetId: AnalyticsWidgetId) {
    const page = settings.pages.find((item) => item.id === pageId)
    const layout = getWidgetLayout(widgetId, page?.widgetLayouts?.[widgetId])
    updatePageWidgetLayout(pageId, widgetId, { height: getNextOption(widgetHeightOptions, layout.height) })
  }

  function resizePageWidget(pageId: string, widgetId: AnalyticsWidgetId, layout: AnalyticsWidgetLayout) {
    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => {
        if (page.id !== pageId) return page
        const currentLayout = getWidgetLayout(widgetId, page.widgetLayouts?.[widgetId])

        return {
          ...page,
          widgetLayouts: {
            ...page.widgetLayouts,
            [widgetId]: {
              ...currentLayout,
              ...layout,
            },
          },
        }
      }),
    }))
    setSaveStatus('')
  }

  function startWidgetResize(
    event: PointerEvent<HTMLElement>,
    pageId: string,
    widgetId: AnalyticsWidgetId,
    axis: ResizeAxis,
    layout: Required<AnalyticsWidgetLayout>,
  ) {
    event.preventDefault()
    event.stopPropagation()

    const grid = event.currentTarget.closest('.analytics-admin__preview-grid')
    if (!(grid instanceof HTMLElement)) return

    const gridStyles = window.getComputedStyle(grid)
    const columnGap = Number.parseFloat(gridStyles.columnGap || '16') || 16
    const rowGap = Number.parseFloat(gridStyles.rowGap || '16') || 16
    const columnStep = (grid.clientWidth - columnGap * 11) / 12
    const rowStep = 88 + rowGap
    const startX = event.clientX
    const startY = event.clientY
    const startWidth = layout.width
    const startHeight = layout.height

    function handlePointerMove(moveEvent: globalThis.PointerEvent) {
      const nextLayout: AnalyticsWidgetLayout = {}

      if (axis === 'width' || axis === 'both') {
        const rawWidth = startWidth + Math.round((moveEvent.clientX - startX) / Math.max(columnStep, 1))
        nextLayout.width = getNearestOption(widgetWidthOptions, Math.min(12, Math.max(3, rawWidth)))
      }

      if (axis === 'height' || axis === 'both') {
        const rawHeight = startHeight + Math.round((moveEvent.clientY - startY) / Math.max(rowStep, 1))
        nextLayout.height = getNearestOption(widgetHeightOptions, Math.min(8, Math.max(2, rawHeight)))
      }

      resizePageWidget(pageId, widgetId, nextLayout)
    }

    function handlePointerUp() {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp, { once: true })
  }

  function handlePreviewWidgetPointerDown(
    event: PointerEvent<HTMLDivElement>,
    pageId: string,
    widgetId: AnalyticsWidgetId,
    layout: Required<AnalyticsWidgetLayout>,
  ) {
    if (isNoDragTarget(event.target)) return

    const rect = event.currentTarget.getBoundingClientRect()
    const isRightEdge = event.clientX >= rect.right - widgetResizeEdgeSize
    const isBottomEdge = event.clientY >= rect.bottom - widgetResizeEdgeSize

    if (isRightEdge || isBottomEdge) {
      const axis: ResizeAxis = isRightEdge && isBottomEdge ? 'both' : isRightEdge ? 'width' : 'height'
      startWidgetResize(event, pageId, widgetId, axis, layout)
      return
    }

    startWidgetMove(event, pageId, widgetId)
  }

  function startWidgetMove(event: PointerEvent<HTMLElement>, pageId: string, widgetId: AnalyticsWidgetId) {
    if (isNoDragTarget(event.target)) return

    event.preventDefault()
    event.stopPropagation()

    const movingWidget: DraggedWidget = { pageId, source: 'page', widgetId }
    let currentDropTarget: WidgetDropTarget | null = null
    setDraggedWidget(movingWidget)
    setDropTarget(null)

    function handlePointerMove(moveEvent: globalThis.PointerEvent) {
      const targetElement = document
        .elementFromPoint(moveEvent.clientX, moveEvent.clientY)
        ?.closest('[data-preview-widget-id]')

      if (!(targetElement instanceof HTMLElement)) return
      const targetWidgetId = targetElement.dataset.previewWidgetId as AnalyticsWidgetId | undefined
      if (!targetWidgetId || targetWidgetId === widgetId) return

      const rect = targetElement.getBoundingClientRect()
      const position = moveEvent.clientX > rect.left + rect.width / 2 ? 'after' : 'before'
      currentDropTarget = { pageId, position, widgetId: targetWidgetId }
      setDropTarget(currentDropTarget)
    }

    function handlePointerUp() {
      setSettings((current) => ({
        ...current,
        pages: current.pages.map((page) => {
          if (page.id !== pageId) return page
          const nextWidgetIds = page.widgetIds.filter((id) => id !== widgetId)
          const targetWidgetId = currentDropTarget?.pageId === pageId ? currentDropTarget.widgetId : null
          const targetIndex = targetWidgetId ? nextWidgetIds.indexOf(targetWidgetId) : -1

          if (targetIndex === -1) {
            return { ...page, widgetIds: [...nextWidgetIds, widgetId] }
          }

          const insertIndex = targetIndex + (currentDropTarget?.position === 'after' ? 1 : 0)
          nextWidgetIds.splice(insertIndex, 0, widgetId)
          return { ...page, widgetIds: nextWidgetIds }
        }),
      }))
      setDraggedWidget(null)
      setDropTarget(null)
      setSaveStatus('')
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp, { once: true })
  }

  function movePageWidget(pageId: string, widgetId: AnalyticsWidgetId, direction: -1 | 1) {
    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => {
        if (page.id !== pageId) return page
        const currentIndex = page.widgetIds.indexOf(widgetId)
        const nextIndex = currentIndex + direction
        if (currentIndex === -1 || nextIndex < 0 || nextIndex >= page.widgetIds.length) return page

        const nextWidgetIds = [...page.widgetIds]
        const [movedWidget] = nextWidgetIds.splice(currentIndex, 1)
        nextWidgetIds.splice(nextIndex, 0, movedWidget)

        return { ...page, widgetIds: nextWidgetIds }
      }),
    }))
    setSaveStatus('')
  }

  function dropPageWidget(pageId: string, targetWidgetId: AnalyticsWidgetId, position: WidgetDropTarget['position']) {
    if (!draggedWidget || draggedWidget.pageId !== pageId) {
      setDraggedWidget(null)
      setDropTarget(null)
      return
    }

    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => {
        if (page.id !== pageId) return page
        if (draggedWidget.source === 'page' && draggedWidget.widgetId === targetWidgetId) return page
        if (draggedWidget.source === 'palette' && page.widgetIds.includes(draggedWidget.widgetId)) return page

        const nextWidgetIds = draggedWidget.source === 'page'
          ? page.widgetIds.filter((widgetId) => widgetId !== draggedWidget.widgetId)
          : [...page.widgetIds]
        const targetIndex = nextWidgetIds.indexOf(targetWidgetId)
        const insertIndex = targetIndex === -1
          ? nextWidgetIds.length
          : targetIndex + (position === 'after' ? 1 : 0)
        nextWidgetIds.splice(insertIndex, 0, draggedWidget.widgetId)

        return { ...page, widgetIds: nextWidgetIds }
      }),
    }))
    setDraggedWidget(null)
    setDropTarget(null)
    setSaveStatus('')
  }

  function updateDropTarget(event: DragEvent<HTMLDivElement>, pageId: string, widgetId: AnalyticsWidgetId) {
    if (!draggedWidget || draggedWidget.pageId !== pageId) return
    event.preventDefault()

    const rect = event.currentTarget.getBoundingClientRect()
    const position = event.clientX > rect.left + rect.width / 2 ? 'after' : 'before'
    setDropTarget({ pageId, position, widgetId })
  }

  function dropWidgetAtEnd(pageId: string) {
    if (!draggedWidget || draggedWidget.pageId !== pageId) {
      setDraggedWidget(null)
      setDropTarget(null)
      return
    }

    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => {
        if (page.id !== pageId) return page
        if (draggedWidget.source === 'palette' && page.widgetIds.includes(draggedWidget.widgetId)) return page

        const nextWidgetIds = draggedWidget.source === 'page'
          ? page.widgetIds.filter((widgetId) => widgetId !== draggedWidget.widgetId)
          : [...page.widgetIds]

        return { ...page, widgetIds: [...nextWidgetIds, draggedWidget.widgetId] }
      }),
    }))
    setDraggedWidget(null)
    setDropTarget(null)
    setSaveStatus('')
  }

  function removePageWidget(pageId: string, widgetId: AnalyticsWidgetId) {
    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => {
        if (page.id !== pageId || page.widgetIds.length <= 1) return page
        const { [widgetId]: _removedLayout, ...remainingLayouts } = page.widgetLayouts ?? {}

        return { ...page, widgetIds: page.widgetIds.filter((id) => id !== widgetId), widgetLayouts: remainingLayouts }
      }),
    }))
    setSaveStatus('')
  }

  async function handleSave() {
    setSaving(true)
    setSaveStatus('')

    try {
      const saved = await updateAnalyticsSettings(settings)
      setSettings(saved)
      setPreviewPageId((currentPageId) => (
        saved.pages.some((page) => page.id === currentPageId) ? currentPageId : saved.pages[0]?.id ?? ''
      ))
      setIndustryConfigs((current) => ({
        ...current,
        [saved.industry]: saved,
      }))
      setSaveStatus('Конфигурация сохранена')
    } catch (error) {
      setSaveStatus(error instanceof Error ? error.message : 'Не удалось сохранить конфигурацию')
    } finally {
      setSaving(false)
    }
  }

  function renderDropPreview(pageId: string, targetWidgetId: AnalyticsWidgetId, position: WidgetDropTarget['position']) {
    if (!draggedWidget || draggedWidget.pageId !== pageId) return null
    if (
      dropTarget?.pageId !== pageId
      || dropTarget.widgetId !== targetWidgetId
      || dropTarget.position !== position
    ) {
      return null
    }
    if (draggedWidget.source === 'page' && draggedWidget.widgetId === targetWidgetId) return null

    const widget = getAnalyticsWidget(draggedWidget.widgetId)
    const layout = getWidgetLayout(draggedWidget.widgetId, previewPage?.widgetLayouts?.[draggedWidget.widgetId])

    return (
      <div
        className={[
          getAnalyticsConfiguredWidgetClassName(draggedWidget.widgetId, layout),
          'analytics-admin__preview-placeholder',
        ].join(' ')}
        onDragOver={(event) => {
          event.preventDefault()
          setDropTarget({ pageId, position, widgetId: targetWidgetId })
        }}
        onDrop={(event) => {
          event.preventDefault()
          dropPageWidget(pageId, targetWidgetId, position)
        }}
      >
        <GripVertical aria-hidden="true" size={15} strokeWidth={2} />
        <span>{widget?.title ?? draggedWidget.widgetId}</span>
        <small>{getLayoutLabel(layout)}</small>
      </div>
    )
  }

  return (
    <PageContainer>
      <section className="analytics-admin">
        <header className="analytics-admin__header">
          <div>
            <span>ExtBel IoT Platform</span>
            <h1>ExtBel Analytics</h1>
          </div>
          <button className="statistics-button statistics-button--primary" disabled={isSaving} onClick={handleSave} type="button">
            <Save aria-hidden="true" size={16} strokeWidth={2} />
            <span>{isSaving ? 'Сохранение...' : 'Сохранить'}</span>
          </button>
        </header>

        <div className="analytics-admin__mode-tabs" role="tablist" aria-label="Режим настройки аналитики">
          <button
            className={adminMode === 'structure' ? 'is-active' : ''}
            onClick={() => setAdminMode('structure')}
            type="button"
          >
            <ListChecks aria-hidden="true" size={16} strokeWidth={2} />
            <span>Структура</span>
          </button>
          <button
            className={adminMode === 'preview' ? 'is-active' : ''}
            onClick={() => setAdminMode('preview')}
            type="button"
          >
            <Eye aria-hidden="true" size={16} strokeWidth={2} />
            <span>Превью-конструктор</span>
          </button>
        </div>

        <div className="analytics-admin__grid">
          <section className="analytics-admin__panel">
            <div className="analytics-admin__panel-title">
              <div className="analytics-admin__panel-title-main">
                <SlidersHorizontal aria-hidden="true" size={18} strokeWidth={2} />
                <h2>Отраслевая сборка</h2>
              </div>
            </div>
            <div className="analytics-admin__segments">
              {industries.map((industry) => (
                <button
                  className={settings.industry === industry ? 'analytics-admin__segment is-active' : 'analytics-admin__segment'}
                  key={industry}
                  onClick={() => applyIndustry(industry)}
                  type="button"
                >
                  {analyticsIndustryLabels[industry]}
                </button>
              ))}
            </div>
          </section>

          <section className="analytics-admin__panel">
            <div className="analytics-admin__panel-title">
              <div className="analytics-admin__panel-title-main">
                <h2>Разделы</h2>
              </div>
            </div>
            <div className="analytics-admin__checks">
              {statisticsTabs
                .filter((tab) => tab.id !== 'transport')
                .map((tab) => (
                  <label className="analytics-admin__check" key={tab.id}>
                    <input
                      checked={enabledTabs.has(tab.id)}
                      onChange={(event) => toggleTab(tab.id, event.currentTarget.checked)}
                      type="checkbox"
                    />
                    <span>{tab.label}</span>
                  </label>
                ))}
            </div>
          </section>
        </div>

        {adminMode === 'structure' ? (
          <section className="analytics-admin__panel">
            <div className="analytics-admin__panel-title">
              <div className="analytics-admin__panel-title-main">
                <h2>Страницы и блоки</h2>
              </div>
              <button className="analytics-admin__icon-button" onClick={addPage} title="Добавить страницу" type="button">
                <Plus aria-hidden="true" size={16} strokeWidth={2} />
              </button>
            </div>
            <div className="analytics-admin__pages">
              {settings.pages.map((page) => (
                <article className="analytics-admin__page" key={page.id}>
                  <header className="analytics-admin__page-header">
                    <div className="analytics-admin__page-fields">
                      <label className="analytics-admin__field analytics-admin__field--title">
                        <span>Название</span>
                        <input
                          onChange={(event) => updatePage(page.id, { title: event.currentTarget.value })}
                          value={page.title}
                        />
                      </label>
                      <label className="analytics-admin__field analytics-admin__field--tab">
                        <span>Таб</span>
                        <select
                          onChange={(event) => updatePage(page.id, { tabId: event.currentTarget.value as StatisticsTabId })}
                          value={page.tabId}
                        >
                          {statisticsTabs
                            .filter((tab) => tab.id !== 'transport')
                            .map((tab) => (
                              <option key={tab.id} value={tab.id}>{tab.label}</option>
                            ))}
                        </select>
                      </label>
                    </div>
                    <button
                      className="analytics-admin__icon-button analytics-admin__icon-button--danger"
                      disabled={settings.pages.length <= 1}
                      onClick={() => removePage(page.id)}
                      title="Удалить страницу"
                      type="button"
                    >
                      <Trash2 aria-hidden="true" size={16} strokeWidth={2} />
                    </button>
                  </header>
                  <div className="analytics-admin__selected-widgets">
                    {page.widgetIds.map((widgetId, index) => {
                      const widget = getAnalyticsWidget(widgetId)

                      return (
                        <div
                          className={[
                            'analytics-admin__selected-widget',
                            draggedWidget?.pageId === page.id && draggedWidget.widgetId === widgetId ? 'is-dragging' : '',
                            dropTarget?.pageId === page.id && dropTarget.widgetId === widgetId ? `is-drop-${dropTarget.position}` : '',
                          ].filter(Boolean).join(' ')}
                          draggable
                          key={widgetId}
                          onDragEnd={() => {
                            setDraggedWidget(null)
                            setDropTarget(null)
                          }}
                          onDragOver={(event) => updateDropTarget(event, page.id, widgetId)}
                          onDragStart={() => {
                            setDraggedWidget({ pageId: page.id, source: 'page', widgetId })
                            setDropTarget(null)
                          }}
                          onDrop={() => dropPageWidget(page.id, widgetId, dropTarget?.position ?? 'before')}
                        >
                          <GripVertical aria-hidden="true" size={16} strokeWidth={2} />
                          <span>{widget?.title ?? widgetId}</span>
                          <button
                            disabled={index === 0}
                            onClick={() => movePageWidget(page.id, widgetId, -1)}
                            title="Выше"
                            type="button"
                          >
                            <ArrowUp aria-hidden="true" size={14} strokeWidth={2} />
                          </button>
                          <button
                            disabled={index === page.widgetIds.length - 1}
                            onClick={() => movePageWidget(page.id, widgetId, 1)}
                            title="Ниже"
                            type="button"
                          >
                            <ArrowDown aria-hidden="true" size={14} strokeWidth={2} />
                          </button>
                        </div>
                      )
                    })}
                    <div
                      className={[
                        'analytics-admin__drop-end',
                        draggedWidget?.pageId === page.id ? 'is-visible' : '',
                      ].filter(Boolean).join(' ')}
                      onDragOver={(event) => {
                        if (draggedWidget?.pageId === page.id) {
                          event.preventDefault()
                          const lastWidgetId = page.widgetIds.at(-1)
                          setDropTarget(lastWidgetId ? { pageId: page.id, position: 'after', widgetId: lastWidgetId } : null)
                        }
                      }}
                      onDrop={() => dropWidgetAtEnd(page.id)}
                    >
                      В конец
                    </div>
                  </div>
                  <div className="analytics-admin__widget-grid">
                    {analyticsConstructorWidgets.map((widget) => (
                      <label className="analytics-admin__widget" key={widget.id}>
                        <input
                          checked={page.widgetIds.includes(widget.id)}
                          onChange={(event) => togglePageWidget(page.id, widget.id, event.currentTarget.checked)}
                          type="checkbox"
                        />
                        <span>
                          <strong>{getAnalyticsWidget(widget.id)?.title}</strong>
                          <small>{widget.description}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {adminMode === 'preview' && previewPage ? (
          <section className="analytics-admin__preview-shell">
            <aside className="analytics-admin__preview-sidebar">
              <div className="analytics-admin__panel-title analytics-admin__preview-sidebar-title">
                <div className="analytics-admin__panel-title-main">
                  <h2>Превью страницы</h2>
                </div>
                <button className="analytics-admin__icon-button" onClick={addPage} title="Добавить страницу" type="button">
                  <Plus aria-hidden="true" size={16} strokeWidth={2} />
                </button>
              </div>

              <label className="analytics-admin__field">
                <span>Страница</span>
                <select onChange={(event) => setPreviewPageId(event.currentTarget.value)} value={previewPage.id}>
                  {settings.pages.map((page) => (
                    <option key={page.id} value={page.id}>{page.title}</option>
                  ))}
                </select>
              </label>

              <div className="analytics-admin__preview-pages-wrap">
                <span>Страницы</span>
                <div className="analytics-admin__preview-pages">
                  {settings.pages.map((page) => (
                    <button
                      className={page.id === previewPage.id ? 'is-active' : ''}
                      key={page.id}
                      onClick={() => {
                        setPreviewPageId(page.id)
                        setActivePaletteGroupId(page.tabId)
                      }}
                      type="button"
                    >
                      <strong>{page.title}</strong>
                      <span>{statisticsTabs.find((tab) => tab.id === page.tabId)?.label ?? page.tabId}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="analytics-admin__preview-palette">
                <div className="analytics-admin__preview-palette-head">
                  <span>Доступные блоки</span>
                  <strong>{activePaletteWidgets.length}</strong>
                </div>

                <div className="analytics-admin__preview-palette-tabs" aria-label="Категории блоков">
                  {analyticsConstructorWidgetGroups.map((group) => {
                    const availableCount = group.widgets.filter((widget) => !previewPage.widgetIds.includes(widget.id)).length

                    return (
                      <button
                        className={group.id === activePaletteGroup?.id ? 'is-active' : ''}
                        key={group.id}
                        onClick={() => setActivePaletteGroupId(group.id)}
                        type="button"
                      >
                        <span>{group.title}</span>
                        <small>{availableCount}</small>
                      </button>
                    )
                  })}
                </div>

                <div className="analytics-admin__preview-palette-list">
                  {activePaletteWidgets.length ? activePaletteWidgets.map((widget) => (
                    <button
                      draggable
                      key={widget.id}
                      onClick={() => togglePageWidget(previewPage.id, widget.id, true)}
                      onDragEnd={() => {
                        setDraggedWidget(null)
                        setDropTarget(null)
                      }}
                      onDragStart={() => {
                        setDraggedWidget({ pageId: previewPage.id, source: 'palette', widgetId: widget.id })
                        setDropTarget(null)
                      }}
                      type="button"
                    >
                      <GripVertical aria-hidden="true" size={15} strokeWidth={2} />
                      <span>
                        <strong>{widget.title}</strong>
                        <small>{widget.description}</small>
                      </span>
                    </button>
                  )) : (
                    <p>Все блоки этой категории уже добавлены</p>
                  )}
                </div>
              </div>
            </aside>

            <div className="analytics-admin__preview-canvas">
              <header className="analytics-admin__preview-header">
                <div>
                  <span>{statisticsTabs.find((tab) => tab.id === previewPage.tabId)?.label ?? previewPage.tabId}</span>
                  <h2>{previewPage.title}</h2>
                </div>
                <button
                  className="analytics-admin__icon-button analytics-admin__icon-button--danger"
                  disabled={settings.pages.length <= 1}
                  onClick={() => removePage(previewPage.id)}
                  title="Удалить страницу"
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={16} strokeWidth={2} />
                </button>
              </header>

              <div className="analytics-admin__preview-grid">
                {previewPage.widgetIds.map((widgetId) => {
                  const widget = getAnalyticsWidget(widgetId)
                  const layout = getWidgetLayout(widgetId, previewPage.widgetLayouts?.[widgetId])

                  return (
                    <Fragment key={widgetId}>
                      {renderDropPreview(previewPage.id, widgetId, 'before')}
                      <div
                        className={[
                          getAnalyticsConfiguredWidgetClassName(widgetId, layout),
                          'analytics-admin__preview-widget',
                          draggedWidget?.pageId === previewPage.id && draggedWidget.widgetId === widgetId ? 'is-dragging' : '',
                          dropTarget?.pageId === previewPage.id && dropTarget.widgetId === widgetId ? `is-drop-${dropTarget.position}` : '',
                        ].filter(Boolean).join(' ')}
                        data-preview-widget-id={widgetId}
                        key={widgetId}
                        onDragEnd={() => {
                          setDraggedWidget(null)
                          setDropTarget(null)
                        }}
                        onDragOver={(event) => updateDropTarget(event, previewPage.id, widgetId)}
                        onDrop={() => dropPageWidget(previewPage.id, widgetId, dropTarget?.position ?? 'before')}
                        onPointerDown={(event) => handlePreviewWidgetPointerDown(event, previewPage.id, widgetId, layout)}
                      >
                        <div className="analytics-admin__preview-widget-toolbar">
                          <span>
                            <GripVertical aria-hidden="true" size={15} strokeWidth={2} />
                            {widget?.title ?? widgetId}
                          </span>
                          <div className="analytics-admin__preview-widget-actions">
                            <button
                              onClick={(event) => {
                                event.stopPropagation()
                                cycleWidgetWidth(previewPage.id, widgetId)
                              }}
                              onMouseDown={(event) => event.stopPropagation()}
                              title="Изменить ширину блока"
                              type="button"
                            >
                              <Maximize2 aria-hidden="true" size={14} strokeWidth={2} />
                              <small>{Math.round((layout.width / 12) * 100)}%</small>
                            </button>
                            <button
                              onClick={(event) => {
                                event.stopPropagation()
                                cycleWidgetHeight(previewPage.id, widgetId)
                              }}
                              onMouseDown={(event) => event.stopPropagation()}
                              title="Изменить высоту блока"
                              type="button"
                            >
                              <Rows3 aria-hidden="true" size={14} strokeWidth={2} />
                              <small>{layout.height}</small>
                            </button>
                            <button
                              disabled={previewPage.widgetIds.length <= 1}
                              onClick={() => removePageWidget(previewPage.id, widgetId)}
                              title="Удалить блок"
                              type="button"
                            >
                              <X aria-hidden="true" size={14} strokeWidth={2} />
                            </button>
                          </div>
                        </div>
                        <div className="analytics-admin__preview-widget-body">
                          {renderAnalyticsConfiguredWidget(widgetId)}
                        </div>
                        <div className="analytics-admin__resize-handle analytics-admin__resize-handle--right" />
                        <div className="analytics-admin__resize-handle analytics-admin__resize-handle--bottom" />
                        <div className="analytics-admin__resize-handle analytics-admin__resize-handle--corner" />
                      </div>
                      {renderDropPreview(previewPage.id, widgetId, 'after')}
                    </Fragment>
                  )
                })}
                <div
                  className={[
                    'analytics-admin__preview-drop-end',
                    draggedWidget?.pageId === previewPage.id ? 'is-visible' : '',
                  ].filter(Boolean).join(' ')}
                  onDragOver={(event) => {
                    if (draggedWidget?.pageId === previewPage.id) {
                      event.preventDefault()
                      const lastWidgetId = previewPage.widgetIds.at(-1)
                      setDropTarget(lastWidgetId ? { pageId: previewPage.id, position: 'after', widgetId: lastWidgetId } : null)
                    }
                  }}
                  onDrop={() => dropWidgetAtEnd(previewPage.id)}
                >
                  Перетащите блок сюда
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {saveStatus ? <p className="analytics-admin__status">{saveStatus}</p> : null}
      </section>
    </PageContainer>
  )
}
