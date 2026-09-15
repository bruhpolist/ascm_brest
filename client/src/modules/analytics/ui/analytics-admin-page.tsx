import { ArrowDown, ArrowUp, GripVertical, Plus, Save, SlidersHorizontal, Trash2 } from 'lucide-react'
import { type DragEvent, useEffect, useMemo, useState } from 'react'
import { PageContainer } from '../../../shared/ui/page-container'
import { statisticsTabs, type StatisticsTabId } from '../widgets/statistics-dashboard/model/statistics-data'
import { getAnalyticsSettings, updateAnalyticsSettings } from '../api/analytics-settings'
import {
  analyticsIndustryLabels,
  analyticsPresetSettings,
  analyticsWidgets,
  defaultAnalyticsSettings,
  getAnalyticsWidget,
  type AnalyticsIndustry,
  type AnalyticsModuleSettings,
  type AnalyticsPageConfig,
  type AnalyticsWidgetId,
} from '../model/analytics-config'

const industries = Object.keys(analyticsPresetSettings) as AnalyticsIndustry[]

type WidgetDropTarget = {
  pageId: string
  position: 'after' | 'before'
  widgetId: AnalyticsWidgetId
}

function updatePageWidget(page: AnalyticsPageConfig, widgetId: AnalyticsWidgetId, checked: boolean): AnalyticsPageConfig {
  const widgetIds = checked
    ? Array.from(new Set([...page.widgetIds, widgetId]))
    : page.widgetIds.filter((id) => id !== widgetId)

  return { ...page, widgetIds }
}

export function AnalyticsAdminPage() {
  const [settings, setSettings] = useState<AnalyticsModuleSettings>(defaultAnalyticsSettings)
  const [industryConfigs, setIndustryConfigs] = useState<Record<AnalyticsIndustry, AnalyticsModuleSettings>>(analyticsPresetSettings)
  const [draggedWidget, setDraggedWidget] = useState<{ pageId: string; widgetId: AnalyticsWidgetId } | null>(null)
  const [dropTarget, setDropTarget] = useState<WidgetDropTarget | null>(null)
  const [saveStatus, setSaveStatus] = useState('')
  const [isSaving, setSaving] = useState(false)

  useEffect(() => {
    getAnalyticsSettings()
      .then((savedSettings) => {
        setSettings(savedSettings)
        setIndustryConfigs((current) => ({
          ...current,
          [savedSettings.industry]: savedSettings,
        }))
      })
      .catch(() => undefined)
  }, [])

  const enabledTabs = useMemo(() => new Set(settings.visibleTabs), [settings.visibleTabs])

  function applyIndustry(industry: AnalyticsIndustry) {
    const nextIndustryConfigs = {
      ...industryConfigs,
      [settings.industry]: settings,
    }

    setIndustryConfigs(nextIndustryConfigs)
    setSettings({
      ...(nextIndustryConfigs[industry] ?? analyticsPresetSettings[industry]),
      industry,
      updatedAt: settings.updatedAt,
    })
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

    setSettings((current) => ({
      ...current,
      pages: [
        ...current.pages,
        {
          id: `analytics-page-${Date.now()}`,
          tabId,
          title: `Страница ${pageNumber}`,
          widgetIds: ['summary'],
        },
      ],
      visibleTabs: Array.from(new Set([...current.visibleTabs, tabId])),
    }))
    setSaveStatus('')
  }

  function removePage(pageId: string) {
    setSettings((current) => ({
      ...current,
      pages: current.pages.length > 1 ? current.pages.filter((page) => page.id !== pageId) : current.pages,
    }))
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
    if (!draggedWidget || draggedWidget.pageId !== pageId || draggedWidget.widgetId === targetWidgetId) {
      setDraggedWidget(null)
      setDropTarget(null)
      return
    }

    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => {
        if (page.id !== pageId) return page
        const nextWidgetIds = page.widgetIds.filter((widgetId) => widgetId !== draggedWidget.widgetId)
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
    const lastWidgetId = settings.pages.find((page) => page.id === pageId)?.widgetIds.at(-1)
    if (!lastWidgetId) {
      setDraggedWidget(null)
      setDropTarget(null)
      return
    }

    dropPageWidget(pageId, lastWidgetId, 'after')
  }

  async function handleSave() {
    setSaving(true)
    setSaveStatus('')

    try {
      const saved = await updateAnalyticsSettings(settings)
      setSettings(saved)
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
                          setDraggedWidget({ pageId: page.id, widgetId })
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
                  {analyticsWidgets.map((widget) => (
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

        {saveStatus ? <p className="analytics-admin__status">{saveStatus}</p> : null}
      </section>
    </PageContainer>
  )
}
