import type { StatisticsTabId } from '../widgets/statistics-dashboard/model/statistics-data'

export type AnalyticsIndustry = 'energy' | 'water'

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

export type AnalyticsWidget = {
  id: AnalyticsWidgetId
  title: string
  description: string
  defaultTab: StatisticsTabId
}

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

export const analyticsWidgets: AnalyticsWidget[] = [
  {
    id: 'summary',
    title: 'Сводные показатели',
    description: 'Текущая нагрузка, активные фидеры, риск аварии и температура.',
    defaultTab: 'overview',
  },
  {
    id: 'load-forecast',
    title: 'Прогноз нагрузки',
    description: 'Графики прогноза по часу, дню, неделе и месяцу.',
    defaultTab: 'load-forecast',
  },
  {
    id: 'substation-load',
    title: 'Нагрузка объектов',
    description: 'Сравнение загруженности ключевых объектов инфраструктуры.',
    defaultTab: 'overview',
  },
  {
    id: 'feeder-status',
    title: 'Статус оборудования',
    description: 'Оборудование в норме, предупреждении и критическом состоянии.',
    defaultTab: 'overview',
  },
  {
    id: 'risk-matrix',
    title: 'Риски и факторы',
    description: 'Матрица риска, проблемное оборудование и рекомендации.',
    defaultTab: 'risks',
  },
  {
    id: 'incident-history',
    title: 'История инцидентов',
    description: 'Динамика аварийности и повторяемых событий.',
    defaultTab: 'risks',
  },
  {
    id: 'repairs',
    title: 'Ремонты',
    description: 'Плановые работы, рекомендации и карточки ремонтов.',
    defaultTab: 'repairs',
  },
  {
    id: 'telemetry',
    title: 'Телеметрия',
    description: 'Показания устройств и состояние каналов сбора данных.',
    defaultTab: 'telemetry',
  },
  {
    id: 'weather',
    title: 'Метеофакторы',
    description: 'Влияние погоды на нагрузку и риски.',
    defaultTab: 'weather',
  },
  {
    id: 'warnings',
    title: 'Предупреждения',
    description: 'Активные предупреждения и история их обработки.',
    defaultTab: 'warnings',
  },
]

export const analyticsIndustryLabels: Record<AnalyticsIndustry, string> = {
  energy: 'Энергетика',
  water: 'Водоканал',
}

export const analyticsPresetSettings: Record<AnalyticsIndustry, AnalyticsModuleSettings> = {
  energy: {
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
  },
  water: {
    enabled: true,
    industry: 'water',
    visibleTabs: ['overview', 'risks', 'telemetry', 'repairs', 'warnings'],
    pages: [
      {
        id: 'water-control',
        title: 'Контроль водоканала',
        tabId: 'overview',
        widgetIds: ['summary', 'telemetry', 'warnings'],
      },
      {
        id: 'water-maintenance',
        title: 'Риски и обслуживание',
        tabId: 'risks',
        widgetIds: ['risk-matrix', 'incident-history', 'repairs'],
      },
    ],
  },
}

export const defaultAnalyticsSettings = analyticsPresetSettings.energy

export function getAnalyticsWidget(id: AnalyticsWidgetId) {
  return analyticsWidgets.find((widget) => widget.id === id)
}
