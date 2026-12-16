import type { ReportTelemetry, DeviceAssessment } from './report-analytics'
import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  AlertCircle,
  Bell,
  Bus,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Cloud,
  Grid2X2,
  ShieldAlert,
  ThermometerSun,
  TrainFront,
  TrendingDown,
  TrendingUp,
  Wrench,
  Zap,
} from 'lucide-react'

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

export type StatisticsTab = {
  id: StatisticsTabId
  label: string
  icon: LucideIcon
}

export type AiAnalysisRecord = {
  id: string
  periodStart: string
  periodEnd: string
  status: 'running' | 'completed' | 'failed'
  model: string
  triggerType: 'manual' | 'scheduled'
  responsePayload: AiStatisticsAnalysis | null
  errorMessage: string | null
  createdAt: string
  completedAt: string | null
}

export type AiStatisticsAnalysis = {
  schemaVersion?: string
  status?: string
  summary?: {
    activeFeeders?: number
    currentTemperatureC?: number | null
    currentLoadMw?: number
    headline?: string
    loadTrendPercent?: number
    overallRisk?: 'low' | 'medium' | 'high' | 'critical' | string
    riskIndex?: number
    totalFeeders?: number
  }
  warnings?: {
    resolve?: Array<{ externalKey?: string; reason?: string }>
    upsert?: WarningAlert[]
  }
  risks?: {
    distribution?: Array<{ color?: string; label: string; value: number }>
    equipment?: RiskEquipment[]
    factors?: Array<{ label: string; value: number }>
    metrics?: Array<Partial<RiskMetric> & { id: string }>
    recommendations?: string[]
  }
  repairs?: {
    proposedRepairs?: RepairTask[]
    recommendations?: RepairRecommendation[]
  }
  loadForecast?: {
    insight?: {
      description: string
      title: string
    }
    periodSources?: Partial<Record<LoadForecastPeriod | 'month', string>>
    periodSeries?: Partial<Record<LoadForecastPeriod | 'month', Array<{ actual: number | null; forecast: number | null; time: string }>>>
    series?: Array<{ actual: number | null; forecast: number | null; time: string }>
    source?: 'ai-with-server-baseline' | 'server-baseline' | string
    substations?: SubstationForecast[]
  }
  telemetry?: ReportTelemetry
  dataQuality?: Array<{
    code?: string
    affectedDeviceIds?: string[]
    level?: 'info' | 'warning' | 'critical' | string
    message?: string
  }>
}

export const statisticsTabs: StatisticsTab[] = [
  { id: 'overview', label: 'Обзор', icon: Grid2X2 },
  { id: 'load-forecast', label: 'Прогноз нагрузки', icon: TrendingUp },
  { id: 'risks', label: 'Риски и аварии', icon: AlertCircle },
  { id: 'telemetry', label: 'Телеметрия', icon: Zap },
  { id: 'repairs', label: 'Ремонты', icon: Wrench },
  { id: 'weather', label: 'Метеоданные', icon: Cloud },
  { id: 'warnings', label: 'Предупреждения', icon: Bell },
  { id: 'transport', label: 'Подвижный состав', icon: TrainFront },
]

export type StatSummaryCard = {
  title: string
  numericValue?: number
  valueText: string
  unit?: string
  hint: string
  tone: 'blue' | 'orange' | 'green' | 'red'
  icon: LucideIcon
  hintIcon: LucideIcon
}

export const statSummaryCards: StatSummaryCard[] = [
  {
    title: 'Текущая нагрузка',
    numericValue: 3847,
    valueText: '3,847',
    unit: 'МВт',
    hint: '+12% от вчера',
    tone: 'blue',
    icon: Activity,
    hintIcon: TrendingUp,
  },
  {
    title: 'Риск аварии',
    valueText: 'Средний',
    hint: '3 предупреждения',
    tone: 'orange',
    icon: AlertCircle,
    hintIcon: AlertCircle,
  },
  {
    title: 'Активные фидеры',
    valueText: '47 / 50',
    hint: '94% доступность',
    tone: 'green',
    icon: CheckCircle2,
    hintIcon: CheckCircle2,
  },
  {
    title: 'Температура',
    numericValue: 28,
    valueText: '+28',
    unit: '°C',
    hint: 'Жарко',
    tone: 'red',
    icon: ThermometerSun,
    hintIcon: TrendingUp,
  },
]

export const loadForecastData = [
  { time: '00:00', actual: 2200, forecast: 2100 },
  { time: '03:00', actual: 1850, forecast: 1900 },
  { time: '06:00', actual: 2400, forecast: 2600 },
  { time: '09:00', actual: 3200, forecast: 3300 },
  { time: '12:00', actual: 3850, forecast: 4500 },
  { time: '15:00', actual: 4100, forecast: 4650 },
  { time: '18:00', actual: 4550, forecast: 5200 },
  { time: '21:00', actual: 3900, forecast: 4600 },
]

export const substationLoadData = [
  { name: 'ТП №1', load: 86 },
  { name: 'ТП №2', load: 93 },
  { name: 'ТП №3', load: 68 },
  { name: 'ТП №4', load: 78 },
  { name: 'ТП №5', load: 97 },
]

export type FeederStatus = 'normal' | 'warning' | 'critical'

export type Feeder = {
  id: string
  current: number
  temperature: number
  status: FeederStatus
  substation?: string
}

export const feederStatusLabels: Record<FeederStatus, string> = {
  normal: 'Норма',
  warning: 'Внимание',
  critical: 'Критично',
}

export const feeders: Feeder[] = [
  { id: 'ЛВ 1', current: 145, status: 'normal', substation: 'ТП №1', temperature: 42 },
  { id: 'ЛВ 2', current: 178, status: 'warning', substation: 'ТП №2', temperature: 58 },
  { id: 'ЛВ 3', current: 132, status: 'normal', substation: 'ТП №3', temperature: 38 },
  { id: 'ЛВ 4', current: 201, status: 'critical', substation: 'ТП №2', temperature: 72 },
  { id: 'ЛВ 5', current: 156, status: 'normal', substation: 'ТП №5', temperature: 45 },
]

export type WarningTone = 'danger' | 'warning' | 'info'

export type SystemWarning = {
  id: string
  title: string
  description: string
  meta: string
  tone: WarningTone
}

export const systemWarnings: SystemWarning[] = [
  {
    id: 'av4-temperature',
    title: 'Критическая температура на фидере ЛВ 4',
    description:
      'Температура достигла 72°C (норма до 60°C). Рекомендуется снизить нагрузку или провести проверку оборудования.',
    meta: '14:28 • ТП №2',
    tone: 'danger',
  },
  {
    id: 'ps5-overload',
    title: 'Прогноз перегрузки на ТП №5',
    description:
      'Ожидается перегрузка на 8% в период с 18:00 до 21:00 из-за высокой температуры воздуха (+28°C).',
    meta: '14:15 • ТП №5',
    tone: 'warning',
  },
  {
    id: 'repair-complete',
    title: 'Плановый ремонт завершён',
    description: 'Завершён плановый ремонт трансформатора А 3 на ТП №1. Оборудование введено в эксплуатацию.',
    meta: '13:45 • ТП №1',
    tone: 'info',
  },
]

export const trainIcon = Bus

export type LoadForecastMetric = {
  id: string
  label: string
  value: string
  description: string
  tone: 'blue' | 'orange' | 'violet'
  icon: LucideIcon
}

export const loadForecastMetrics: LoadForecastMetric[] = [
  {
    id: 'temperature',
    label: 'Температура',
    value: '+28°C',
    description: 'Высокая температура увеличивает нагрузку на ~15% из-за кондиционирования',
    tone: 'orange',
    icon: ThermometerSun,
  },
  {
    id: 'weekday',
    label: 'День недели',
    value: 'Четверг',
    description: 'Рабочий день с типичным пиком потребления в 18:00-21:00',
    tone: 'blue',
    icon: CalendarDays,
  },
  {
    id: 'storm',
    label: 'Гроза',
    value: 'Не ожидается',
    description: 'Низкий риск аварий из-за погодных условий',
    tone: 'violet',
    icon: Cloud,
  },
]

export type LoadForecastPeriod = 'hour' | 'day' | 'week'

export const loadForecastPeriods: Array<{ id: LoadForecastPeriod; label: string }> = [
  { id: 'hour', label: 'Час вперед' },
  { id: 'day', label: 'День вперед' },
  { id: 'week', label: 'Неделя вперед' },
]

export const loadForecastSeries: Record<LoadForecastPeriod, Array<{ label: string; actual: number; forecast: number }>> = {
  day: [
    { label: '00:00', actual: 2200, forecast: 2250 },
    { label: '03:00', actual: 1840, forecast: 1900 },
    { label: '06:00', actual: 2420, forecast: 2550 },
    { label: '09:00', actual: 3180, forecast: 3300 },
    { label: '12:00', actual: 3860, forecast: 4050 },
    { label: '15:00', actual: 4120, forecast: 4300 },
    { label: '18:00', actual: 4510, forecast: 4820 },
    { label: '21:00', actual: 3920, forecast: 4210 },
  ],
  hour: [
    { label: '15:00', actual: 3847, forecast: 3920 },
    { label: '16:00', actual: 3980, forecast: 4100 },
    { label: '17:00', actual: 4230, forecast: 4380 },
    { label: '18:00', actual: 4380, forecast: 4500 },
    { label: '19:00', actual: 4310, forecast: 4440 },
    { label: '20:00', actual: 4140, forecast: 4260 },
    { label: '21:00', actual: 3920, forecast: 4050 },
    { label: '22:00', actual: 3680, forecast: 3820 },
  ],
  week: [
    { label: 'Пн', actual: 3900, forecast: 4100 },
    { label: 'Вт', actual: 4040, forecast: 4210 },
    { label: 'Ср', actual: 4180, forecast: 4330 },
    { label: 'Чт', actual: 3847, forecast: 4820 },
    { label: 'Пт', actual: 0, forecast: 4760 },
    { label: 'Сб', actual: 0, forecast: 4380 },
    { label: 'Вс', actual: 0, forecast: 4210 },
  ],
}

export const loadForecastInsight = {
  title: 'Прогноз: рост нагрузки на 653 МВт (+17%)',
  description:
    'Ожидается вечерний пик потребления в 18:00 с нагрузкой 4500 МВт. Основные факторы: высокая температура воздуха (+28°C), включение кондиционеров.',
}

export type LoadForecastFactor = {
  id: string
  title: string
  value: string
  description: string
  tone: 'blue' | 'green' | 'orange' | 'violet'
  icon: LucideIcon
}

export const loadForecastFactors: LoadForecastFactor[] = [
  {
    id: 'weekday',
    title: 'День недели',
    value: 'Понедельник',
    description: 'Рабочий день с высокой утренней нагрузкой',
    tone: 'blue',
    icon: CalendarDays,
  },
  {
    id: 'holiday',
    title: 'Праздничные дни',
    value: 'Нет',
    description: 'Обычный рабочий день, без праздников',
    tone: 'green',
    icon: CheckCircle2,
  },
  {
    id: 'preholiday',
    title: 'Предпраздничные дни',
    value: 'Нет',
    description: 'Стандартный режим работы',
    tone: 'green',
    icon: CheckCircle2,
  },
  {
    id: 'daytime',
    title: 'Время суток',
    value: 'Вечерний пик',
    description: 'Ожидается повышенная нагрузка 18:00-21:00',
    tone: 'orange',
    icon: Clock3,
  },
  {
    id: 'season',
    title: 'Сезон',
    value: 'Зима',
    description: 'Повышенная нагрузка из-за отопления',
    tone: 'violet',
    icon: ThermometerSun,
  },
  {
    id: 'vacation',
    title: 'Школьные каникулы',
    value: 'Нет',
    description: 'Обычная нагрузка в школах и транспорте',
    tone: 'blue',
    icon: TrainFront,
  },
  {
    id: 'events',
    title: 'Крупные мероприятия',
    value: 'Нет запланированных',
    description: 'Отсутствуют фестивали, парады и прочие крупные городские мероприятия',
    tone: 'green',
    icon: Bell,
  },
]

export type SubstationForecast = {
  id: string
  name: string
  current: number
  forecastHour: string | number | null
  forecastDay: string | number | null
  forecastSource?: string
  forecastWeek?: number | null
  forecastMonth?: number | null
  risk: 'Низкий' | 'Средний' | 'Высокий' | 'Критический' | 'Нет оценки'
  factors: string[]
}

export const substationForecasts: SubstationForecast[] = [
  {
    id: 'tp-1',
    name: 'ТП №1',
    current: 85,
    forecastHour: '88(+3)',
    forecastDay: '92(+7)',
    risk: 'Низкий',
    factors: ['Температура +28°C', 'Вечерний пик'],
  },
  {
    id: 'tp-2',
    name: 'ТП №2',
    current: 92,
    forecastHour: '95(+3)',
    forecastDay: '98(+6)',
    risk: 'Высокий',
    factors: ['Перегрузка', 'Ремонт ТП №3'],
  },
  {
    id: 'tp-3',
    name: 'ТП №3',
    current: 68,
    forecastHour: '0',
    forecastDay: '0',
    risk: 'Средний',
    factors: ['Плановый ремонт'],
  },
  {
    id: 'tp-4',
    name: 'ТП №4',
    current: 78,
    forecastHour: '82(+4)',
    forecastDay: '88(+10)',
    risk: 'Низкий',
    factors: ['Стабильная нагрузка'],
  },
  {
    id: 'tp-5',
    name: 'ТП №5',
    current: 95,
    forecastHour: '98(+3)',
    forecastDay: '102(+7)',
    risk: 'Критический',
    factors: ['Критическая перегрузка', 'Высокая температура'],
  },
]

export type RepairsMetric = {
  id: string
  label: string
  value: string
  hint: string
  tone: 'blue' | 'green' | 'orange' | 'violet'
  icon: LucideIcon
}

export const repairsMetrics: RepairsMetric[] = [
  {
    id: 'planned',
    label: 'Запланировано',
    value: '4',
    hint: '2 срочных',
    tone: 'blue',
    icon: CalendarDays,
  },
  {
    id: 'in-progress',
    label: 'В процессе',
    value: '0',
    hint: 'Нет активных работ',
    tone: 'orange',
    icon: Wrench,
  },
  {
    id: 'completed',
    label: 'Завершено (30 дней)',
    value: '2',
    hint: '100% успешных',
    tone: 'green',
    icon: CheckCircle2,
  },
  {
    id: 'risk-reduction',
    label: 'Снижение рисков',
    value: '62%',
    hint: 'После планового ТО',
    tone: 'violet',
    icon: TrendingDown,
  },
]

export type RepairRecommendation = {
  id: string
  equipment: string
  priority: 'Срочно' | 'Высокий' | 'Средний'
  reason: string
  date: string
  time: string
  effect: string
}

export const repairRecommendations: RepairRecommendation[] = [
  {
    id: 'av-4',
    equipment: 'ЛВ 4',
    priority: 'Срочно',
    reason: 'Критическая температура',
    date: '28.02.2026',
    time: '02:00-06:00',
    effect: 'Снижение риска: 65%',
  },
  {
    id: 'tsn-2',
    equipment: 'А 2',
    priority: 'Высокий',
    reason: 'Высокий риск отказа',
    date: '01.03.2026',
    time: '01:00-07:00',
    effect: 'Снижение риска: 78%',
  },
  {
    id: 'vl-110-5',
    equipment: 'ЛВ 5',
    priority: 'Средний',
    reason: 'Плановое обслуживание',
    date: '15-18.03.2026',
    time: 'Межсезонье, низкая температура',
    effect: 'Снижение риска: 45%',
  },
]

export type RepairStatus = 'planned' | 'in-progress' | 'completed'
export type RepairPriority = 'Критический' | 'Высокий' | 'Средний' | 'Низкий'

export type RepairTask = {
  alarmId?: string | null
  commentsCount?: number
  deviceId?: string | null
  id: string
  serviceRequestId?: string | null
  equipment: string
  repairType: string
  substation: string
  date: string
  duration: string
  time: string
  priority: RepairPriority
  reason: string
  impact: string
  status: RepairStatus
  executorName?: string | null
}

export type RepairComment = {
  authorName: string
  createdAt: string
  id: string
  message: string
  timeLabel: string
}

export const repairStatusTabs: Array<{ id: RepairStatus; label: string }> = [
  { id: 'planned', label: 'Запланированные работы' },
  { id: 'in-progress', label: 'В работе' },
  { id: 'completed', label: 'Завершённые работы' },
]

export const repairTasks: RepairTask[] = [
  {
    id: 'repair-av-4',
    equipment: 'ЛВ 4',
    repairType: 'Текущий',
    substation: 'ТП №2',
    date: '22.07.2026',
    duration: '4 часа',
    time: '02:00-06:00',
    priority: 'Критический',
    reason: 'Критическая температура 72°C',
    impact: 'Перераспределение на ЛВ 2, ЛВ 3',
    status: 'planned',
    executorName: null,
    commentsCount: 0,
  },
  {
    id: 'repair-tsn-2',
    equipment: 'А 2',
    repairType: 'Средний',
    substation: 'ТП №1',
    date: '23.07.2026',
    duration: '6 часов',
    time: '01:00-07:00',
    priority: 'Высокий',
    reason: 'Повышенный износ, риск отказа 23%',
    impact: 'Работа от резервного А 1',
    status: 'planned',
    executorName: null,
    commentsCount: 0,
  },
  {
    id: 'repair-vl-110-5',
    equipment: 'ЛВ 5',
    repairType: 'Текущий',
    substation: 'ТП №5',
    date: '24.07.2026',
    duration: '6 часов',
    time: '01:00-07:00',
    priority: 'Средний',
    reason: 'Плановое обслуживание опор',
    impact: 'Снижение пропускной способности на 30%',
    status: 'planned',
    executorName: null,
    commentsCount: 0,
  },
  {
    id: 'repair-vr-3',
    equipment: 'МВ 3',
    repairType: 'Осмотр',
    substation: 'ТП №1',
    date: '25.07.2026',
    duration: '8 часов',
    time: '00:00-08:00',
    priority: 'Средний',
    reason: 'Плановое техобслуживание',
    impact: 'Работа от МВ 1, МВ 2',
    status: 'planned',
    executorName: null,
    commentsCount: 0,
  },
  {
    id: 'repair-current-tsn-1',
    equipment: 'А 1',
    repairType: 'Текущий',
    substation: 'ТП №1',
    date: '22.07.2026',
    duration: '5 дней',
    time: '09:00-18:00',
    priority: 'Средний',
    reason: 'Замена масла, проверка обмоток, калибровка датчиков',
    impact: 'Работа по резервной схеме',
    status: 'in-progress',
    executorName: 'Петров Петр Петрович',
    commentsCount: 3,
  },
  {
    id: 'repair-tsn-1',
    equipment: 'А 1',
    repairType: 'Капитальный ремонт',
    substation: 'ТП №1',
    date: '23.07.2026',
    duration: '5 дней',
    time: '09:00-18:00',
    priority: 'Низкий',
    reason: 'Замена масла, проверка обмоток, калибровка датчиков',
    impact: 'Работа по резервной схеме',
    status: 'completed',
    executorName: 'Петров Петр Петрович',
    commentsCount: 0,
  },
  {
    id: 'repair-av-7',
    equipment: 'ЛВ 7',
    repairType: 'Устранение перегрузки',
    substation: 'ТП №3',
    date: '24.07.2026',
    duration: '2 часа',
    time: '02:00-04:00',
    priority: 'Низкий',
    reason: 'Перераспределение нагрузки, проверка контактов',
    impact: 'Нагрузка вернулась к штатному уровню',
    status: 'completed',
    executorName: 'Иванов Иван Иванович',
    commentsCount: 0,
  },
]

export const repairSubstationOptions = Array.from({ length: 8 }, (_, index) => `ТП №${index + 1}`)

export const repairEquipmentOptions = [
  'ЛВ 1',
  'ЛВ 2',
  'ЛВ 3',
  'ЛВ 4',
  'ЛВ 5',
  'ЛВ 6',
  'ЛВ 7',
  'ЛВ 8',
  'МВ 3',
  'А 1',
  'А 2',
  'А 3',
  'ЗВ',
  'ПЗШ',
  'Секция шин 10 кВ',
]

export const repairTypeOptions = ['Текущий', 'Средний', 'Капитальный ремонт', 'Осмотр', 'Аварийный']

export type WarningSeverity = 'critical' | 'warning' | 'info' | 'resolved'

export type WarningSummaryMetric = {
  id: WarningSeverity
  label: string
  value: number
}

export type WarningAlert = {
  externalKey?: string
  id: string
  severity: Exclude<WarningSeverity, 'resolved'>
  title: string
  time: string
  description: string
  equipment: string
  location: string
  actions: string[]
  active: boolean
  createdAt?: string
  resolvedAt?: string | null
  updatedAt?: string
}

export const warningSummaryMetrics: WarningSummaryMetric[] = [
  { id: 'critical', label: 'Критические', value: 1 },
  { id: 'warning', label: 'Предупреждения', value: 2 },
  { id: 'info', label: 'Информационные', value: 1 },
  { id: 'resolved', label: 'Решено сегодня', value: 2 },
]

export const warningAlerts: WarningAlert[] = [
  {
    id: 'feeder-av-4-temperature',
    severity: 'critical',
    title: 'Критическая температура на фидере ЛВ 4',
    time: '14:28',
    description: 'Температура достигла 72°C (норма до 60°C). Рекомендуется снизить нагрузку или провести проверку оборудования.',
    equipment: 'ЛВ 4',
    location: 'ТП №2',
    actions: ['Снизить нагрузку', 'Запланировать ремонт'],
    active: true,
  },
  {
    id: 'tp-5-overload-forecast',
    severity: 'warning',
    title: 'Прогноз перегрузки на ТП №5',
    time: '14:15',
    description: 'Ожидается перегрузка на 8% в период с 18:00 до 21:00 из-за высокой температуры воздуха (+28°C).',
    equipment: 'ТП №5',
    location: 'ТП №5',
    actions: ['Перераспределить нагрузку', 'Просмотреть прогноз'],
    active: true,
  },
  {
    id: 'tsn-2-temperature',
    severity: 'warning',
    title: 'Повышенная температура трансформатора А 2',
    time: '13:45',
    description: 'Температура обмотки 68°C, масла 78°C. Нагрузка 95% от номинальной. Рекомендуется мониторинг.',
    equipment: 'А 2',
    location: 'ТП №3',
    actions: ['Мониторить', 'Снизить нагрузку'],
    active: true,
  },
  {
    id: 'tp-7-maintenance',
    severity: 'info',
    title: 'Плановое обслуживание ТП №7',
    time: '12:00',
    description: 'Запланировано плановое обслуживание на 20.06.2024 с 09:00 до 15:00. Нагрузка будет перераспределена.',
    equipment: 'ТП №7',
    location: 'ТП №7',
    actions: ['Просмотреть план'],
    active: true,
  },
  {
    id: 'repair-completed-tp-1',
    severity: 'info',
    title: 'Плановый ремонт завершён',
    time: '11:35',
    description: 'Завершён плановый ремонт трансформатора А 3. Оборудование введено в эксплуатацию.',
    equipment: 'А 3',
    location: 'ТП №1',
    actions: [],
    active: false,
    resolvedAt: new Date().toISOString(),
  },
  {
    id: 'load-normalized-av-2',
    severity: 'warning',
    title: 'Нагрузка фидера ЛВ 2 нормализована',
    time: '10:20',
    description: 'После перераспределения нагрузка снизилась до 72% от номинальной.',
    equipment: 'ЛВ 2',
    location: 'ТП №2',
    actions: [],
    active: false,
    resolvedAt: new Date().toISOString(),
  },
]

export type TelemetryMetricTone = 'blue' | 'green' | 'orange' | 'red' | 'violet'

export type TelemetryMetric = {
  id: string
  label: string
  value: string
  hint: string
  tone: TelemetryMetricTone
  icon: LucideIcon
}

export type TelemetryDeviceStatus = 'online' | 'warning' | 'offline'

export type TelemetryDevice = {
  id: string
  name: string
  type: 'Трансформатор' | 'Выпрямитель'
  substation: string
  status: TelemetryDeviceStatus
  voltage: string
  current: string
  temperature: string
  load: string
  efficiency: string
  lastUpdate: string
}

export type TelemetryHistoryPoint = {
  label: string
  voltage: number
  current: number
  temperature: number
  load: number
}

export type TelemetryEquipmentCard = {
  id: string
  name: string
  type: 'transformer' | 'rectifier' | 'other'
  status: TelemetryDeviceStatus
  location: string
  efficiency: string
  lastUpdate: string
  assessment?: DeviceAssessment
  parameters: Array<{
    label: string
    value: string
    tone?: 'default' | 'warning' | 'danger' | 'success'
  }>
}

export const telemetryMetrics: TelemetryMetric[] = [
  {
    id: 'average-current',
    label: 'Средний ток',
    value: '161.5 А',
    hint: '',
    tone: 'blue',
    icon: Activity,
  },
  {
    id: 'average-voltage',
    label: 'Среднее напряжение',
    value: '219.2 В',
    hint: '',
    tone: 'violet',
    icon: Zap,
  },
  {
    id: 'max-temperature',
    label: 'Макс. температура',
    value: '72°C',
    hint: '',
    tone: 'orange',
    icon: ThermometerSun,
  },
  {
    id: 'total-power',
    label: 'Общая мощность',
    value: '353.5 МВт',
    hint: '',
    tone: 'green',
    icon: TrendingUp,
  },
]

export type TelemetryFeederStatus = 'normal' | 'warning' | 'critical'

export type TelemetryFeeder = {
  id: string
  current: string
  voltage: string
  power: string
  temperature: string
  frequency: string
  status: TelemetryFeederStatus
}

export const telemetryFeeders: TelemetryFeeder[] = [
  { id: 'ЛВ 1', current: '178', voltage: '218', power: '38.8', temperature: '58°C', frequency: '50.01', status: 'warning' },
  { id: 'ЛВ 2', current: '178', voltage: '218', power: '38.8', temperature: '58°C', frequency: '50.01', status: 'warning' },
  { id: 'ЛВ 3', current: '132', voltage: '221', power: '29.2', temperature: '38°C', frequency: '50.02', status: 'normal' },
  { id: 'ЛВ 4', current: '201', voltage: '216', power: '43.4', temperature: '72°C', frequency: '50', status: 'critical' },
  { id: 'ЛВ 5', current: '156', voltage: '220', power: '34.3', temperature: '45°C', frequency: '50.01', status: 'normal' },
  { id: 'ЛВ 6', current: '163', voltage: '219', power: '35.7', temperature: '48°C', frequency: '50.02', status: 'normal' },
  { id: 'ЛВ 7', current: '142', voltage: '221', power: '31.4', temperature: '41°C', frequency: '50.01', status: 'normal' },
  { id: 'ЛВ 8', current: '189', voltage: '217', power: '41', temperature: '62°C', frequency: '50', status: 'warning' },
  { id: 'ЛВ 9', current: '138', voltage: '220', power: '30.4', temperature: '39°C', frequency: '50.02', status: 'normal' },
  { id: 'ЛВ 8', current: '171', voltage: '219', power: '37.4', temperature: '52°C', frequency: '50.01', status: 'normal' },
]

export const telemetryDevices: TelemetryDevice[] = [
  {
    id: 'av-1',
    name: 'ЛВ 1',
    type: 'Выпрямитель',
    substation: 'ТП №1',
    status: 'online',
    voltage: '10.2 кВ',
    current: '145 А',
    temperature: '42°C',
    load: '68%',
    efficiency: '97.8%',
    lastUpdate: '5 сек назад',
  },
  {
    id: 'av-4',
    name: 'ЛВ 4',
    type: 'Выпрямитель',
    substation: 'ТП №2',
    status: 'warning',
    voltage: '10.0 кВ',
    current: '201 А',
    temperature: '72°C',
    load: '91%',
    efficiency: '94.1%',
    lastUpdate: '8 сек назад',
  },
  {
    id: 'av-8',
    name: 'ЛВ 8',
    type: 'Выпрямитель',
    substation: 'ТП №3',
    status: 'online',
    voltage: '825 В',
    current: '320 А',
    temperature: '38°C',
    load: '74%',
    efficiency: '96.4%',
    lastUpdate: '4 сек назад',
  },
  {
    id: 'av-10',
    name: 'ЛВ 8',
    type: 'Выпрямитель',
    substation: 'ТП №5',
    status: 'offline',
    voltage: '0 В',
    current: '0 А',
    temperature: '24°C',
    load: '0%',
    efficiency: '0%',
    lastUpdate: '12 мин назад',
  },
]

export const telemetryHistory: Record<string, TelemetryHistoryPoint[]> = {
  'av-1': [
    { label: '10:00', voltage: 10.1, current: 132, temperature: 39, load: 62 },
    { label: '10:30', voltage: 10.2, current: 138, temperature: 40, load: 64 },
    { label: '11:00', voltage: 10.2, current: 142, temperature: 41, load: 66 },
    { label: '11:30', voltage: 10.3, current: 146, temperature: 42, load: 68 },
    { label: '12:00', voltage: 10.2, current: 145, temperature: 42, load: 68 },
  ],
  'av-4': [
    { label: '10:00', voltage: 10.1, current: 172, temperature: 61, load: 78 },
    { label: '10:30', voltage: 10.0, current: 184, temperature: 65, load: 83 },
    { label: '11:00', voltage: 10.0, current: 193, temperature: 69, load: 87 },
    { label: '11:30', voltage: 9.9, current: 199, temperature: 71, load: 90 },
    { label: '12:00', voltage: 10.0, current: 201, temperature: 72, load: 91 },
  ],
  'av-8': [
    { label: '10:00', voltage: 812, current: 286, temperature: 34, load: 68 },
    { label: '10:30', voltage: 818, current: 298, temperature: 35, load: 70 },
    { label: '11:00', voltage: 822, current: 306, temperature: 37, load: 72 },
    { label: '11:30', voltage: 824, current: 315, temperature: 38, load: 73 },
    { label: '12:00', voltage: 825, current: 320, temperature: 38, load: 74 },
  ],
  'av-10': [
    { label: '10:00', voltage: 820, current: 292, temperature: 36, load: 70 },
    { label: '10:30', voltage: 818, current: 278, temperature: 35, load: 66 },
    { label: '11:00', voltage: 402, current: 90, temperature: 31, load: 28 },
    { label: '11:30', voltage: 0, current: 0, temperature: 25, load: 0 },
    { label: '12:00', voltage: 0, current: 0, temperature: 24, load: 0 },
  ],
}

export const telemetryEquipmentCards: TelemetryEquipmentCard[] = [
  {
    id: 'tr-1-details',
    name: 'А 1',
    type: 'transformer',
    status: 'online',
    location: 'Работает',
    efficiency: '',
    lastUpdate: '',
    parameters: [
      { label: 'Мощность', value: '48.2 МВт' },
      { label: 'Нагрузка', value: '82%' },
      { label: 'Темп. обмотки', value: '55°C' },
      { label: 'Темп. масла', value: '62°C' },
    ],
  },
  {
    id: 'tr-2-details',
    name: 'А 2',
    type: 'transformer',
    status: 'warning',
    location: 'Перегрев',
    efficiency: '',
    lastUpdate: '',
    parameters: [
      { label: 'Мощность', value: '52.8 МВт' },
      { label: 'Нагрузка', value: '95%' },
      { label: 'Темп. обмотки', value: '68°C', tone: 'danger' },
      { label: 'Темп. масла', value: '78°C', tone: 'danger' },
    ],
  },
  {
    id: 'tr-3-details',
    name: 'А 3',
    type: 'transformer',
    status: 'offline',
    location: 'Отключен',
    efficiency: '',
    lastUpdate: '',
    parameters: [
      { label: 'Мощность', value: '0 МВт' },
      { label: 'Нагрузка', value: '0%' },
      { label: 'Темп. обмотки', value: '28°C' },
      { label: 'Темп. масла', value: '32°C' },
    ],
  },
  {
    id: 'vr-1-details',
    name: 'МВ 1',
    type: 'rectifier',
    status: 'online',
    location: 'Норма',
    efficiency: '',
    lastUpdate: '',
    parameters: [
      { label: 'Напряжение DC', value: '825 В' },
      { label: 'Ток DC', value: '1250 А' },
      { label: 'Напряжение AC', value: '380 В' },
      { label: 'Температура', value: '48°C' },
    ],
  },
  {
    id: 'vr-2-details',
    name: 'МВ 2',
    type: 'rectifier',
    status: 'online',
    location: 'Норма',
    efficiency: '',
    lastUpdate: '',
    parameters: [
      { label: 'Напряжение DC', value: '820 В' },
      { label: 'Ток DC', value: '1180 А' },
      { label: 'Напряжение AC', value: '379 В' },
      { label: 'Температура', value: '52°C' },
    ],
  },
  {
    id: 'vr-3-details',
    name: 'МВ 3',
    type: 'rectifier',
    status: 'warning',
    location: 'Внимание',
    efficiency: '',
    lastUpdate: '',
    parameters: [
      { label: 'Напряжение DC', value: '818 В' },
      { label: 'Ток DC', value: '1310 А' },
      { label: 'Напряжение AC', value: '381 В' },
      { label: 'Температура', value: '65°C', tone: 'danger' },
    ],
  },
]

export type RiskMetricTone = 'orange' | 'red' | 'violet' | 'blue'

export type RiskMetric = {
  id: string
  label: string
  value: string
  hint: string
  tone: RiskMetricTone
  icon: LucideIcon
}

export type RiskLevel = 'critical' | 'high' | 'medium' | 'low'

export type RiskEquipment = {
  id: string
  name: string
  type: string
  location: string
  riskIndex: number
  failureProbability: string
  factors: string[]
  plannedRepair: string
  level: RiskLevel
}

export type IncidentHistoryItem = {
  id: string
  equipment: string
  type: string
  date: string
  severity: 'Критический' | 'Высокий' | 'Средний' | 'Низкий'
  status: string
}

export const riskMetrics: RiskMetric[] = [
  {
    id: 'overall-risk',
    label: 'Общий риск',
    value: 'Средний',
    hint: 'Индекс: 64/100',
    tone: 'orange',
    icon: AlertCircle,
  },
  {
    id: 'critical-equipment',
    label: 'Критичное оборудование',
    value: '3',
    hint: 'Требует внимания',
    tone: 'red',
    icon: ShieldAlert,
  },
  {
    id: 'max-failure',
    label: 'Макс. вероятность отказа',
    value: '23%',
    hint: 'А 2 на ТП №2',
    tone: 'violet',
    icon: Activity,
  },
  {
    id: 'incidents-30',
    label: 'Инциденты (30 дней)',
    value: '4',
    hint: '-25% к прошлому месяцу',
    tone: 'blue',
    icon: TrendingDown,
  },
]

export const riskDistribution = [
  { label: 'Критический', value: 1, color: '#ef4444' },
  { label: 'Высокий', value: 2, color: '#f97316' },
  { label: 'Средний', value: 8, color: '#f0b100' },
  { label: 'Низкий', value: 39, color: '#22c55e' },
]

export const riskFactors = [
  { label: 'Износ', value: 78 },
  { label: 'Перегрузка', value: 72 },
  { label: 'Температура', value: 86 },
  { label: 'Погода', value: 42 },
  { label: 'Возраст', value: 64 },
  { label: 'Вибрация', value: 58 },
]

export const riskEquipment: RiskEquipment[] = [
  {
    id: 'tsn-2',
    name: 'А 2',
    type: 'Трансформатор',
    location: 'ТП №2',
    riskIndex: 87,
    failureProbability: '23%',
    factors: ['Перегрев', 'Износ 78%', 'Перегрузка'],
    plannedRepair: '15 марта 2026',
    level: 'critical',
  },
  {
    id: 'av-4',
    name: 'ЛВ 4',
    type: 'Фидер',
    location: 'ТП №2',
    riskIndex: 82,
    failureProbability: '19%',
    factors: ['Температура 72°C', 'Перегрузка'],
    plannedRepair: '10 марта 2026',
    level: 'critical',
  },
  {
    id: 'vl-110-5-risk',
    name: 'ЛВ 5',
    type: 'ВЛ',
    location: 'ТП №5',
    riskIndex: 75,
    failureProbability: '15%',
    factors: ['Износ опор', 'Высокая нагрузка'],
    plannedRepair: '20 марта 2026',
    level: 'high',
  },
  {
    id: 'vr-3-risk',
    name: 'МВ 3',
    type: 'Выпрямитель',
    location: 'ТП №1',
    riskIndex: 68,
    failureProbability: '12%',
    factors: ['Износ 65%', 'Вибрация'],
    plannedRepair: '25 марта 2026',
    level: 'high',
  },
  {
    id: 'tsn-1-risk',
    name: 'А 1',
    type: 'Трансформатор',
    location: 'ТП №1',
    riskIndex: 45,
    failureProbability: '8%',
    factors: ['После ремонта'],
    plannedRepair: '15 июня 2026',
    level: 'medium',
  },
]

export const incidentHistory: IncidentHistoryItem[] = [
  { id: 'incident-av-7', equipment: 'ЛВ 7', type: 'Перегрузка', date: '12.02.2026', severity: 'Средний', status: 'Устранено' },
  { id: 'incident-tsn-4', equipment: 'А 4', type: 'Перегрев', date: '08.02.2026', severity: 'Высокий', status: 'Устранено' },
  { id: 'incident-vl-110-3', equipment: 'ЛВ 3', type: 'Обрыв провода', date: '28.01.2026', severity: 'Критический', status: 'Устранено' },
  { id: 'incident-vr-2', equipment: 'МВ 2', type: 'Сбой', date: '15.01.2026', severity: 'Низкий', status: 'Устранено' },
]

export const riskRecommendations = [
  'А 2 (ТП №2): Срочно провести внеплановый осмотр и диагностику. Рассмотреть снижение нагрузки на 20%.',
  'ЛВ 4 (ТП №2): Снизить ток до номинальных значений, проверить контакты и изоляцию. Перераспределить нагрузку на соседние фидеры.',
  'ЛВ 5 (ТП №5): Ускорить плановый ремонт. Провести обследование опор в приоритетном порядке.',
]
