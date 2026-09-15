export type AnalyticsIndustry = 'energy' | 'water'

export type StatisticsTabId =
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
  | 'load-forecast'
  | 'substation-load'
  | 'feeder-status'
  | 'risk-matrix'
  | 'incident-history'
  | 'repairs'
  | 'telemetry'
  | 'weather'
  | 'warnings'

export type AnalyticsPageConfig = {
  id: string
  title: string
  tabId: StatisticsTabId
  widgetIds: AnalyticsWidgetId[]
}

export type AnalyticsModuleSettings = {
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
  'load-forecast',
  'substation-load',
  'feeder-status',
  'risk-matrix',
  'incident-history',
  'repairs',
  'telemetry',
  'weather',
  'warnings',
] as const

export const defaultAnalyticsSettings: AnalyticsModuleSettings = {
  enabled: true,
  industry: 'energy',
  visibleTabs: ['overview', 'load-forecast', 'risks', 'telemetry', 'repairs', 'weather', 'warnings'],
  pages: [
    {
      id: 'energy-dispatch',
      title: 'Диспетчерский обзор',
      tabId: 'overview',
      widgetIds: ['summary', 'load-forecast', 'substation-load', 'feeder-status', 'warnings'],
    },
    {
      id: 'energy-reliability',
      title: 'Надежность и риски',
      tabId: 'risks',
      widgetIds: ['risk-matrix', 'incident-history', 'repairs'],
    },
    {
      id: 'energy-telemetry',
      title: 'Телеметрия и метео',
      tabId: 'telemetry',
      widgetIds: ['telemetry', 'weather'],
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

export function normalizeAnalyticsSettings(value: unknown): AnalyticsModuleSettings {
  const source = value && typeof value === 'object'
    ? value as Partial<AnalyticsModuleSettings>
    : defaultAnalyticsSettings
  const industry = isIncluded(allowedAnalyticsIndustries, source.industry)
    ? source.industry
    : defaultAnalyticsSettings.industry
  const visibleTabs = Array.isArray(source.visibleTabs)
    ? source.visibleTabs.filter((tab): tab is StatisticsTabId => isIncluded(allowedStatisticsTabs, tab))
    : defaultAnalyticsSettings.visibleTabs
  const pages = Array.isArray(source.pages)
    ? source.pages.map((page, index) => {
      const candidate = page && typeof page === 'object' ? page as Partial<AnalyticsPageConfig> : {}
      const tabId = isIncluded(allowedStatisticsTabs, candidate.tabId) ? candidate.tabId : 'overview'
      const widgetIds = Array.isArray(candidate.widgetIds)
        ? candidate.widgetIds.filter((widget): widget is AnalyticsWidgetId => isIncluded(allowedAnalyticsWidgets, widget))
        : []

      return {
        id: normalizeId(candidate.id, `analytics-page-${index + 1}`),
        tabId,
        title: normalizeTitle(candidate.title, `Страница ${index + 1}`),
        widgetIds: Array.from(new Set(widgetIds)),
      }
    }).filter((page) => page.widgetIds.length > 0).slice(0, 12)
    : defaultAnalyticsSettings.pages

  return {
    enabled: source.enabled !== false,
    industry,
    pages: pages.length ? pages : defaultAnalyticsSettings.pages,
    visibleTabs: Array.from(new Set(visibleTabs.length ? visibleTabs : defaultAnalyticsSettings.visibleTabs)),
  }
}
