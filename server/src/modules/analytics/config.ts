export type AnalyticsIndustry = 'energy' | 'water'

export type StatisticsTabId =
  | `custom-${string}`
  | 'overview'
  | 'load-forecast'
  | 'risks'
  | 'telemetry'
  | 'repairs'
  | 'weather'
  | 'warnings'
  | 'transport'

export type AnalyticsWidgetId =
  | 'summary'
  | 'summary-current-load'
  | 'summary-risk'
  | 'summary-feeders'
  | 'summary-temperature'
  | 'load-forecast'
  | 'substation-load'
  | 'feeder-status'
  | 'risk-matrix'
  | 'risk-overall'
  | 'risk-critical-equipment'
  | 'risk-max-failure'
  | 'risk-incidents'
  | 'risk-charts'
  | 'risk-distribution'
  | 'risk-factors'
  | 'risk-equipment'
  | 'risk-recommendations'
  | 'incident-history'
  | 'repairs'
  | 'repairs-planned'
  | 'repairs-in-progress'
  | 'repairs-completed'
  | 'repairs-risk-reduction'
  | 'repairs-recommendations'
  | 'repairs-list'
  | 'telemetry'
  | 'telemetry-average-current'
  | 'telemetry-average-voltage'
  | 'telemetry-max-temperature'
  | 'telemetry-total-power'
  | 'telemetry-history'
  | 'telemetry-feeders'
  | 'telemetry-transformers'
  | 'telemetry-rectifiers'
  | 'weather'
  | 'warnings'

export type AnalyticsWidgetWidth = 3 | 4 | 6 | 8 | 12
export type AnalyticsWidgetHeight = 2 | 3 | 4 | 5 | 6 | 8 | 'auto'

export type AnalyticsWidgetLayout = {
  width?: AnalyticsWidgetWidth
  height?: AnalyticsWidgetHeight
  heightPx?: number
}

export type AnalyticsPageConfig = {
  description?: string
  id: string
  title: string
  tabId: StatisticsTabId
  widgetIds: AnalyticsWidgetId[]
  widgetLayouts?: Partial<Record<AnalyticsWidgetId, AnalyticsWidgetLayout>>
}

export type AnalyticsModuleSettings = {
  analysisSchedule?: { enabled: boolean; hours: number[] }
  layoutMode?: 'classic' | 'custom'
  enabled: boolean
  industry: AnalyticsIndustry
  visibleTabs: StatisticsTabId[]
  pages: AnalyticsPageConfig[]
  updatedAt?: string
}

export const allowedAnalyticsIndustries = ['energy', 'water'] as const

export const allowedStatisticsTabs = [
  'overview',
  'load-forecast',
  'risks',
  'telemetry',
  'repairs',
  'weather',
  'warnings',
  'transport',
] as const

export const allowedAnalyticsWidgets = [
  'summary',
  'summary-current-load',
  'summary-risk',
  'summary-feeders',
  'summary-temperature',
  'load-forecast',
  'substation-load',
  'feeder-status',
  'risk-matrix',
  'risk-overall',
  'risk-critical-equipment',
  'risk-max-failure',
  'risk-incidents',
  'risk-charts',
  'risk-distribution',
  'risk-factors',
  'risk-equipment',
  'risk-recommendations',
  'incident-history',
  'repairs',
  'repairs-planned',
  'repairs-in-progress',
  'repairs-completed',
  'repairs-risk-reduction',
  'repairs-recommendations',
  'repairs-list',
  'telemetry',
  'telemetry-average-current',
  'telemetry-average-voltage',
  'telemetry-max-temperature',
  'telemetry-total-power',
  'telemetry-history',
  'telemetry-feeders',
  'telemetry-transformers',
  'telemetry-rectifiers',
  'weather',
  'warnings',
] as const

export const allowedAnalyticsWidgetWidths = [3, 4, 6, 8, 12] as const
export const allowedAnalyticsWidgetHeights = [2, 3, 4, 5, 6, 8, 'auto'] as const

export const defaultAnalyticsSettings: AnalyticsModuleSettings = {
  enabled: true,
  industry: 'energy',
  visibleTabs: ['overview', 'load-forecast', 'risks', 'telemetry', 'repairs', 'weather', 'warnings', 'transport'],
  pages: [
      {
        id: 'energy-dispatch',
        title: 'Диспетчерский обзор',
        tabId: 'overview',
        widgetIds: ['summary-current-load', 'summary-risk', 'summary-feeders', 'summary-temperature', 'load-forecast', 'substation-load', 'feeder-status', 'warnings'],
      },
      {
        id: 'energy-reliability',
        title: 'Надежность и риски',
        tabId: 'risks',
        widgetIds: ['risk-overall', 'risk-critical-equipment', 'risk-max-failure', 'risk-incidents', 'risk-distribution', 'risk-factors', 'risk-equipment', 'risk-recommendations', 'incident-history'],
      },
      {
        id: 'energy-telemetry',
        title: 'Телеметрия и метео',
        tabId: 'telemetry',
        widgetIds: ['telemetry-total-power', 'telemetry-average-current', 'telemetry-feeders', 'telemetry-transformers', 'telemetry-rectifiers', 'telemetry-history', 'weather'],
      },
  ],
}

function isIncluded<T extends readonly string[]>(values: T, value: unknown): value is T[number] {
  return typeof value === 'string' && values.includes(value)
}

function normalizeId(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback

  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || fallback
}

function normalizeTitle(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback
  return value.trim().slice(0, 120) || fallback
}

function normalizeWidgetLayouts(value: unknown, widgetIds: AnalyticsWidgetId[]) {
  if (!value || typeof value !== 'object') return undefined
  const source = value as Partial<Record<AnalyticsWidgetId, AnalyticsWidgetLayout>>
  const widgetIdSet = new Set(widgetIds)
  const entries = Object.entries(source).flatMap(([widgetId, layout]) => {
    if (!isIncluded(allowedAnalyticsWidgets, widgetId) || !widgetIdSet.has(widgetId)) return []
    if (!layout || typeof layout !== 'object') return []

    const width = isIncluded(allowedAnalyticsWidgetWidths.map(String), String(layout.width))
      ? Number(layout.width) as AnalyticsWidgetWidth
      : undefined
    const height = isIncluded(allowedAnalyticsWidgetHeights.map(String), String(layout.height))
      ? layout.height === 'auto' ? 'auto' : Number(layout.height) as AnalyticsWidgetHeight
      : undefined

    const heightPx = typeof layout.heightPx === 'number' && Number.isFinite(layout.heightPx)
      && layout.heightPx >= 80 && layout.heightPx <= 5000 ? Math.round(layout.heightPx) : undefined

    if (!width && !height && heightPx === undefined) return []

    return [[widgetId, { ...(width ? { width } : {}), ...(height ? { height } : {}), ...(heightPx !== undefined ? { heightPx } : {}) }]] as const
  })

  return entries.length ? Object.fromEntries(entries) : undefined
}

function isStatisticsTab(value: unknown): value is StatisticsTabId {
  return isIncluded(allowedStatisticsTabs, value) || (typeof value === 'string' && /^custom-[a-z0-9-]{1,73}$/.test(value))
}

export function normalizeAnalyticsSettings(value: unknown): AnalyticsModuleSettings {
  const source = value && typeof value === 'object'
    ? value as Partial<AnalyticsModuleSettings>
    : defaultAnalyticsSettings
  const industry = isIncluded(allowedAnalyticsIndustries, source.industry)
    ? source.industry
    : defaultAnalyticsSettings.industry
  const visibleTabs = Array.isArray(source.visibleTabs)
    ? source.visibleTabs.filter((tab): tab is StatisticsTabId => isStatisticsTab(tab))
    : defaultAnalyticsSettings.visibleTabs
  const pages = Array.isArray(source.pages)
    ? source.pages.map((page, index) => {
      const candidate = page && typeof page === 'object' ? page as Partial<AnalyticsPageConfig> : {}
      const tabId = isStatisticsTab(candidate.tabId) ? candidate.tabId : 'overview'
      const widgetIds = Array.isArray(candidate.widgetIds)
        ? candidate.widgetIds.filter((widget): widget is AnalyticsWidgetId => isIncluded(allowedAnalyticsWidgets, widget))
        : []

      return {
        id: normalizeId(candidate.id, `analytics-page-${index + 1}`),
        tabId,
        ...(typeof candidate.description === 'string' && candidate.description.trim() ? { description: candidate.description.trim().slice(0, 2000) } : {}),
        title: normalizeTitle(candidate.title, `Страница ${index + 1}`),
        widgetIds: Array.from(new Set(widgetIds)),
        widgetLayouts: normalizeWidgetLayouts(candidate.widgetLayouts, Array.from(new Set(widgetIds))),
      }
    }).filter((page) => page.widgetIds.length > 0).slice(0, 12)
    : defaultAnalyticsSettings.pages

  return {
    ...(source.analysisSchedule && typeof source.analysisSchedule.enabled === 'boolean'
      && Array.isArray(source.analysisSchedule.hours) && source.analysisSchedule.hours.length
      && source.analysisSchedule.hours.every((hour) => Number.isInteger(hour) && hour >= 0 && hour <= 23)
      ? { analysisSchedule: { enabled: source.analysisSchedule.enabled, hours: [...new Set(source.analysisSchedule.hours)].sort((a, b) => a - b) } } : {}),
    enabled: source.enabled !== false,
    layoutMode: source.layoutMode === 'classic' ? 'classic' : 'custom',
    industry,
    pages: pages.length ? pages : defaultAnalyticsSettings.pages,
    visibleTabs: Array.from(new Set(visibleTabs.length ? visibleTabs : defaultAnalyticsSettings.visibleTabs)),
  }
}
