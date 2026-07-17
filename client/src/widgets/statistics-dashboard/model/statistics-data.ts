import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  AlertCircle,
  Bell,
  Bus,
  CheckCircle2,
  Cloud,
  Grid2X2,
  ThermometerSun,
  TrainFront,
  TrendingUp,
  Wrench,
  Zap,
} from 'lucide-react'

export type StatisticsTabId =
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
  { name: 'ПС-1', load: 86 },
  { name: 'ПС-2', load: 93 },
  { name: 'ПС-3', load: 68 },
  { name: 'ПС-4', load: 78 },
  { name: 'ПС-5', load: 97 },
]

export type FeederStatus = 'normal' | 'warning' | 'critical'

export type Feeder = {
  id: string
  current: number
  temperature: number
  status: FeederStatus
}

export const feederStatusLabels: Record<FeederStatus, string> = {
  normal: 'Норма',
  warning: 'Внимание',
  critical: 'Критично',
}

export const feeders: Feeder[] = [
  { id: 'АВ-1', current: 145, temperature: 42, status: 'normal' },
  { id: 'АВ-2', current: 178, temperature: 58, status: 'warning' },
  { id: 'АВ-3', current: 132, temperature: 38, status: 'normal' },
  { id: 'АВ-4', current: 201, temperature: 72, status: 'critical' },
  { id: 'АВ-5', current: 156, temperature: 45, status: 'normal' },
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
    title: 'Критическая температура на фидере АВ-4',
    description:
      'Температура достигла 72°C (норма до 60°C). Рекомендуется снизить нагрузку или провести проверку оборудования.',
    meta: '14:28 • ПС-2',
    tone: 'danger',
  },
  {
    id: 'ps5-overload',
    title: 'Прогноз перегрузки на ПС-5',
    description:
      'Ожидается перегрузка на 8% в период с 18:00 до 21:00 из-за высокой температуры воздуха (+28°C).',
    meta: '14:15 • ПС-5',
    tone: 'warning',
  },
  {
    id: 'repair-complete',
    title: 'Плановый ремонт завершён',
    description: 'Завершён плановый ремонт трансформатора ТСН-3 на ПС-1. Оборудование введено в эксплуатацию.',
    meta: '13:45 • ПС-1',
    tone: 'info',
  },
]

export const trainIcon = Bus
