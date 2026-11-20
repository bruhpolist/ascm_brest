import type { StatisticsTabId } from '../widgets/statistics-dashboard/model/statistics-data'

export type AnalyticsIndustry = 'energy' | 'water'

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

export type AnalyticsWidget = {
  id: AnalyticsWidgetId
  title: string
  description: string
  defaultTab: StatisticsTabId
  availableInConstructor?: boolean
  defaultLayout?: AnalyticsWidgetLayout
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
  layoutMode?: 'classic' | 'custom'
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
    description:
      'Текущая нагрузка, активные фидеры, риск аварии и температура.',
    defaultTab: 'overview',
    availableInConstructor: false,
    defaultLayout: { height: 3, width: 12 },
  },
  {
    id: 'summary-current-load',
    title: 'KPI: текущая нагрузка',
    description: 'Одна карточка KPI с текущей нагрузкой.',
    defaultTab: 'overview',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'summary-risk',
    title: 'KPI: риск аварии',
    description: 'Одна карточка KPI с уровнем риска.',
    defaultTab: 'overview',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'summary-feeders',
    title: 'KPI: активные фидеры',
    description: 'Одна карточка KPI с доступностью фидеров.',
    defaultTab: 'overview',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'summary-temperature',
    title: 'KPI: температура',
    description: 'Одна карточка KPI со средней температурой.',
    defaultTab: 'overview',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'load-forecast',
    title: 'Прогноз нагрузки',
    description: 'Графики прогноза по часу, дню, неделе и месяцу.',
    defaultTab: 'load-forecast',
    defaultLayout: { height: 5, width: 12 },
  },
  {
    id: 'substation-load',
    title: 'Нагрузка объектов',
    description: 'Сравнение загруженности ключевых объектов инфраструктуры.',
    defaultTab: 'overview',
    defaultLayout: { height: 4, width: 6 },
  },
  {
    id: 'feeder-status',
    title: 'Статус оборудования',
    description:
      'Оборудование в норме, предупреждении и критическом состоянии.',
    defaultTab: 'overview',
    defaultLayout: { height: 4, width: 6 },
  },
  {
    id: 'risk-matrix',
    title: 'Риски и факторы',
    description: 'Матрица риска, проблемное оборудование и рекомендации.',
    defaultTab: 'risks',
    availableInConstructor: false,
    defaultLayout: { height: 8, width: 12 },
  },
  {
    id: 'risk-overall',
    title: 'KPI: общий риск',
    description: 'Одна карточка KPI общего риска.',
    defaultTab: 'risks',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'risk-critical-equipment',
    title: 'KPI: критичное оборудование',
    description: 'Одна карточка KPI по критичному оборудованию.',
    defaultTab: 'risks',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'risk-max-failure',
    title: 'KPI: вероятность отказа',
    description: 'Одна карточка KPI максимальной вероятности отказа.',
    defaultTab: 'risks',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'risk-incidents',
    title: 'KPI: инциденты',
    description: 'Одна карточка KPI по инцидентам за 30 дней.',
    defaultTab: 'risks',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'risk-charts',
    title: 'Графики рисков',
    description: 'Распределение рисков и факторы влияния.',
    defaultTab: 'risks',
    availableInConstructor: false,
    defaultLayout: { height: 5, width: 12 },
  },
  {
    id: 'risk-distribution',
    title: 'Распределение рисков',
    description: 'Отдельный график распределения уровней риска.',
    defaultTab: 'risks',
    defaultLayout: { height: 4, width: 6 },
  },
  {
    id: 'risk-factors',
    title: 'Факторы риска',
    description: 'Отдельная диаграмма факторов влияния.',
    defaultTab: 'risks',
    defaultLayout: { height: 4, width: 6 },
  },
  {
    id: 'risk-equipment',
    title: 'Таблица оборудования риска',
    description: 'Проблемное оборудование и вероятность отказа.',
    defaultTab: 'risks',
    defaultLayout: { height: 5, width: 12 },
  },
  {
    id: 'risk-recommendations',
    title: 'Рекомендации по рискам',
    description: 'Отдельный блок рекомендаций по снижению рисков.',
    defaultTab: 'risks',
    defaultLayout: { height: 4, width: 12 },
  },
  {
    id: 'incident-history',
    title: 'История инцидентов',
    description: 'Динамика аварийности и повторяемых событий.',
    defaultTab: 'risks',
    defaultLayout: { height: 5, width: 6 },
  },
  {
    id: 'repairs',
    title: 'Ремонты',
    description: 'Плановые работы, рекомендации и карточки ремонтов.',
    defaultTab: 'repairs',
    availableInConstructor: false,
    defaultLayout: { height: 8, width: 12 },
  },
  {
    id: 'repairs-planned',
    title: 'KPI: запланировано',
    description: 'Одна карточка KPI по запланированным ремонтам.',
    defaultTab: 'repairs',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'repairs-in-progress',
    title: 'KPI: в процессе',
    description: 'Одна карточка KPI по активным ремонтам.',
    defaultTab: 'repairs',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'repairs-completed',
    title: 'KPI: завершено',
    description: 'Одна карточка KPI по завершенным работам.',
    defaultTab: 'repairs',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'repairs-risk-reduction',
    title: 'KPI: снижение рисков',
    description: 'Одна карточка KPI по эффекту ремонтов.',
    defaultTab: 'repairs',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'repairs-recommendations',
    title: 'Рекомендации по ремонтам',
    description: 'Отдельный блок рекомендаций по планированию.',
    defaultTab: 'repairs',
    defaultLayout: { height: 4, width: 12 },
  },
  {
    id: 'repairs-list',
    title: 'Список ремонтов',
    description: 'Отдельный список ремонтных работ.',
    defaultTab: 'repairs',
    defaultLayout: { height: 6, width: 12 },
  },
  {
    id: 'telemetry',
    title: 'Телеметрия',
    description: 'Показания устройств и состояние каналов сбора данных.',
    defaultTab: 'telemetry',
    availableInConstructor: false,
    defaultLayout: { height: 8, width: 12 },
  },
  {
    id: 'telemetry-average-current',
    title: 'KPI: средний ток',
    description: 'Одна телеметрическая KPI-карточка.',
    defaultTab: 'telemetry',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'telemetry-average-voltage',
    title: 'KPI: среднее напряжение',
    description: 'Одна телеметрическая KPI-карточка.',
    defaultTab: 'telemetry',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'telemetry-max-temperature',
    title: 'KPI: макс. температура',
    description: 'Одна телеметрическая KPI-карточка.',
    defaultTab: 'telemetry',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'telemetry-total-power',
    title: 'KPI: общая мощность',
    description: 'Одна телеметрическая KPI-карточка.',
    defaultTab: 'telemetry',
    defaultLayout: { height: 2, width: 3 },
  },
  {
    id: 'telemetry-history',
    title: 'История параметров',
    description: 'Отдельный график истории параметров.',
    defaultTab: 'telemetry',
    defaultLayout: { height: 5, width: 12 },
  },
  {
    id: 'telemetry-feeders',
    title: 'Таблица фидеров',
    description: 'Отдельная таблица данных по фидерам.',
    defaultTab: 'telemetry',
    defaultLayout: { height: 5, width: 12 },
  },
  {
    id: 'telemetry-transformers',
    title: 'Трансформаторы',
    description: 'Отдельные карточки трансформаторов.',
    defaultTab: 'telemetry',
    defaultLayout: { height: 6, width: 6 },
  },
  {
    id: 'telemetry-rectifiers',
    title: 'Выпрямители',
    description: 'Отдельные карточки выпрямителей.',
    defaultTab: 'telemetry',
    defaultLayout: { height: 6, width: 6 },
  },
  {
    id: 'weather',
    title: 'Метеофакторы',
    description: 'Влияние погоды на нагрузку и риски.',
    defaultTab: 'weather',
    defaultLayout: { height: 5, width: 6 },
  },
  {
    id: 'warnings',
    title: 'Предупреждения',
    description: 'Активные предупреждения и история их обработки.',
    defaultTab: 'warnings',
    defaultLayout: { height: 5, width: 12 },
  },
]

export const analyticsIndustryLabels: Record<AnalyticsIndustry, string> = {
  energy: 'Энергетика',
  water: 'Водоканал',
}

export const analyticsPresetSettings: Record<
  AnalyticsIndustry,
  AnalyticsModuleSettings
> = {
  energy: {
    enabled: true,
    industry: 'energy',
    visibleTabs: [
      'overview',
      'load-forecast',
      'risks',
      'telemetry',
      'repairs',
      'weather',
      'warnings',
      'transport',
    ],
    pages: [
      {
        id: 'energy-dispatch',
        title: 'Диспетчерский обзор',
        tabId: 'overview',
        widgetIds: [
          'summary-current-load',
          'summary-risk',
          'summary-feeders',
          'summary-temperature',
          'load-forecast',
          'substation-load',
          'feeder-status',
          'warnings',
        ],
      },
      {
        id: 'energy-reliability',
        title: 'Надежность и риски',
        tabId: 'risks',
        widgetIds: [
          'risk-overall',
          'risk-critical-equipment',
          'risk-max-failure',
          'risk-incidents',
          'risk-distribution',
          'risk-factors',
          'risk-equipment',
          'risk-recommendations',
          'incident-history',
        ],
      },
      {
        id: 'energy-telemetry',
        title: 'Телеметрия и метео',
        tabId: 'telemetry',
        widgetIds: [
          'telemetry-total-power',
          'telemetry-average-current',
          'telemetry-feeders',
          'telemetry-transformers',
          'telemetry-rectifiers',
          'telemetry-history',
          'weather',
        ],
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
        widgetIds: [
          'summary-current-load',
          'summary-risk',
          'telemetry-total-power',
          'telemetry-feeders',
          'warnings',
        ],
      },
      {
        id: 'water-maintenance',
        title: 'Риски и обслуживание',
        tabId: 'risks',
        widgetIds: [
          'risk-overall',
          'risk-distribution',
          'risk-factors',
          'repairs-planned',
          'repairs-recommendations',
          'repairs-list',
        ],
      },
    ],
  },
}

export const defaultAnalyticsSettings = analyticsPresetSettings.energy

// Original StatisticsDashboard sections from a7e6d82^, before page composition.
export function restoreOriginalAnalyticsLayout(
  settings: AnalyticsModuleSettings,
): AnalyticsModuleSettings {
  return {
    ...settings,
    layoutMode: 'classic',
    visibleTabs: [...analyticsPresetSettings.energy.visibleTabs],
  }
}

export function getAnalyticsWidget(id: AnalyticsWidgetId) {
  return analyticsWidgets.find((widget) => widget.id === id)
}
