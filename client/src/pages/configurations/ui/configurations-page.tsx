import { invalidateReportData } from '../../../modules/analytics/widgets/statistics-dashboard/model/report-analytics'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch } from '../../../shared/api/http'
import { PageContainer } from '../../../shared/ui/page-container'
import { AnalysisScheduleSettings } from './analysis-schedule-settings'
import lockIcon from '../../../assets/figma/configuration-lock.svg'

type CompletionStatus = 'draft' | 'in-progress' | 'ready'

type SettingsTabId = 'devices' | 'substations'
type ConfigurationMode = 'thresholds' | 'daily-statistics' | 'analysis-schedule'

type MetricValues = {
  min: string
  average: string
  max: string
  critical: string
}

type MetricCard = {
  aggregation: string
  criticalDirection?: 'above' | 'below'
  criticalRule: string
  description: string
  id: string
  interval: string
  parameterCode: string
  statSource: string
  title: string
  metricName: string
  unit: string
  values: MetricValues
}

type ConfigSectionPayload = {
  cards?: MetricCard[]
  statistics?: DailyStatisticsPayload
}

type ConfigSection = {
  id: string
  title: string
  description: string
  payload: ConfigSectionPayload
  completionStatus: CompletionStatus
  sortOrder: number
  updatedAt?: string
  updatedBy?: string | null
}

type DeviceOption = {
  id: string
  inventoryNumber: string
  name: string
  status: string
  substationCode: string | null
  substationName: string | null
  type: string
}

type DailyStatisticValues = {
  [metricId: string]: string
}

type DailyStatisticRow = {
  deviceId: string
  deviceName: string
  deviceType: string
  inventoryNumber: string
  status: string
  substationCode: string
  substationName: string
  values: DailyStatisticValues
}

type DailyStatisticsPayload = {
  reportDate: string
  rows: DailyStatisticRow[]
}

type DailyReportResponse = DailyStatisticsPayload & {
  completionStatus: CompletionStatus
}

const configurationModes: Array<{ id: ConfigurationMode; label: string }> = [
  { id: 'thresholds', label: 'Пороговые значения' },
  { id: 'daily-statistics', label: 'Ежедневная отчетность' },
]

const settingsTabs: Array<{ id: SettingsTabId; label: string }> = [
  { id: 'devices', label: 'Устройства' },
  { id: 'substations', label: 'Подстанции' },
]

const defaultDeviceCards: MetricCard[] = [
  createMetricCard('device-temperature', 'Температура (°C)', 'Перегрев оборудования, графики, аварии и расчет риска', 'температура', '°C', '20', '40', '90', '100', 'dv.metrics.temperature', 'avg/max', '5m', '>= critical'),
  createMetricCard('device-voltage', 'Напряжение (В)', 'Отклонения напряжения, качество питания и аварийные правила', 'напряжение', 'В', '520', '600', '680', '720', 'dv.metrics.voltage', 'avg/min/max', '1m', '>= critical'),
  createMetricCard('device-current', 'Ток (А)', 'Перегрузка фидеров, выключателей и трансформаторов', 'ток', 'А', '0', '450', '900', '1100', 'dv.metrics.current', 'avg/max/p95', '1m', '>= critical'),
  createMetricCard('device-power', 'Мощность (МВт)', 'Нагрузка устройства, прогноз и сравнение между подстанциями', 'мощность', 'МВт', '0', '1.8', '3.2', '3.8', 'dv.metrics.power', 'avg/max', '5m', '>= critical'),
]

const legacyMetricAliases: Record<string, string> = {
  'device-current': 'current',
  'device-power': 'power',
  'device-temperature': 'temperature',
  'device-voltage': 'voltage',
}

const defaultSubstationCards: MetricCard[] = [
  createMetricCard('substation-total-power', 'Общая мощность (МВт)', 'Суммарная мощность устройств подстанции', 'общая мощность', 'МВт', '0', '8', '14', '16', 'tp.metrics.total_power', 'sum/max', '5m', '>= critical'),
  createMetricCard('substation-load-percent', 'Пиковая загрузка (%)', 'Пиковая загрузка подстанции за смену', 'пиковая загрузка', '%', '0', '60', '85', '95', 'tp.metrics.load', 'max/p95', '5m', '>= critical'),
  createMetricCard('substation-average-current', 'Средний ток (А)', 'Среднее значение тока по устройствам подстанции', 'средний ток', 'А', '0', '450', '850', '1050', 'tp.metrics.current', 'avg/max', '5m', '>= critical'),
  createMetricCard('substation-average-voltage', 'Среднее напряжение (В)', 'Среднее значение напряжения по устройствам подстанции', 'среднее напряжение', 'В', '520', '600', '680', '720', 'tp.metrics.voltage', 'avg/min/max', '5m', '>= critical'),
  createMetricCard('substation-max-temperature', 'Макс. температура (°C)', 'Максимальная температура среди устройств подстанции', 'максимальная температура', '°C', '20', '45', '90', '100', 'tp.metrics.temperature', 'max', '5m', '>= critical'),
]

const defaultSections: ConfigSection[] = [
  {
    id: 'statistics_device_metric_thresholds',
    title: 'Устройства',
    description: 'Границы метрик устройств для телеметрии, графиков, оповещений, рисков и прогноза.',
    completionStatus: 'ready',
    sortOrder: 10,
    payload: { cards: defaultDeviceCards },
  },
  {
    id: 'statistics_substation_metric_thresholds',
    title: 'Подстанции',
    description: 'Границы агрегированных показателей подстанций, рассчитанных по устройствам из базы данных.',
    completionStatus: 'ready',
    sortOrder: 20,
    payload: { cards: defaultSubstationCards },
  },
]

const defaultDeviceCatalog = [
  { prefix: 'MV', name: 'МВ 1', type: 'Масляный выключатель' },
  { prefix: 'MV', name: 'МВ 2', type: 'Масляный выключатель' },
  { prefix: 'MV', name: 'МВ 3', type: 'Масляный выключатель' },
  { prefix: 'MVKV', name: 'МВ КВ 1', type: 'Масляный выключатель катодного выпрямителя' },
  { prefix: 'MVKV', name: 'МВ КВ 2', type: 'Масляный выключатель катодного выпрямителя' },
  { prefix: 'MVKV', name: 'МВ КВ 3', type: 'Масляный выключатель катодного выпрямителя' },
  { prefix: 'LV', name: 'ЛВ 1', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 2', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 3', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 4', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 5', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 6', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 7', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 8', type: 'Линейный выключатель' },
  { prefix: 'ZV', name: 'ЗВ', type: 'Запасной выключатель' },
  { prefix: 'PZSH', name: 'ПЗШ', type: 'Переключатель запасной шины' },
  { prefix: 'A', name: 'А 1', type: 'Трансформатор' },
  { prefix: 'A', name: 'А 2', type: 'Трансформатор' },
  { prefix: 'A', name: 'А 3', type: 'Трансформатор' },
]

const defaultDevices: DeviceOption[] = Array.from({ length: 8 }, (_, substationIndex) => substationIndex + 1).flatMap((substationNumber) => (
  defaultDeviceCatalog.map((device) => ({
    id: `tp-${substationNumber}-${device.prefix.toLowerCase()}-${device.name.replace(/\s+/g, '-').toLowerCase()}`,
    inventoryNumber: `TP${String(substationNumber).padStart(2, '0')}-${device.prefix}-${device.name.replace(/\D/g, '') || '0'}`,
    name: device.name,
    status: substationNumber === 8 && ['МВ 1', 'ЛВ 4'].includes(device.name) ? 'alarm' : [3, 6].includes(substationNumber) && ['МВ 2', 'ПЗШ'].includes(device.name) ? 'offline' : 'online',
    substationCode: `ТП №${substationNumber}`,
    substationName: `Тяговая подстанция №${substationNumber}`,
    type: device.type,
  }))
))

function createMetricCard(
  id: string,
  title: string,
  description: string,
  metricName: string,
  unit: string,
  min: string,
  average: string,
  max: string,
  critical: string,
  statSource: string,
  aggregation: string,
  interval: string,
  criticalRule: string,
  criticalDirection: 'above' | 'below' = 'above',
): MetricCard {
  return {
    aggregation,
    criticalDirection,
    criticalRule,
    description,
    id,
    interval,
    metricName,
    parameterCode: id,
    statSource,
    title,
    unit,
    values: {
      average,
      critical,
      max,
      min,
    },
  }
}

function getSectionForTab(sections: ConfigSection[], tabId: SettingsTabId) {
  const sectionId = tabId === 'devices'
    ? 'statistics_device_metric_thresholds'
    : 'statistics_substation_metric_thresholds'

  return sections.find((section) => section.id === sectionId) ?? defaultSections[tabId === 'devices' ? 0 : 1]
}

function mergeCard(defaultCard: MetricCard, savedCard: MetricCard | undefined) {
  if (!savedCard) return defaultCard

  return {
    ...defaultCard,
    ...savedCard,
    aggregation: savedCard.aggregation ?? defaultCard.aggregation,
    criticalDirection: savedCard.criticalDirection ?? defaultCard.criticalDirection,
    criticalRule: savedCard.criticalRule ?? defaultCard.criticalRule,
    description: savedCard.description ?? defaultCard.description,
    interval: savedCard.interval ?? defaultCard.interval,
    parameterCode: savedCard.parameterCode ?? defaultCard.parameterCode,
    statSource: savedCard.statSource ?? defaultCard.statSource,
    values: {
      ...defaultCard.values,
      ...(savedCard.values ?? {}),
    },
  }
}

function mergeSections(savedSections: ConfigSection[]) {
  const savedById = new Map(savedSections.map((section) => [section.id, section]))

  return defaultSections.map((section) => {
    const saved = savedById.get(section.id)
    const savedCards = new Map((saved?.payload?.cards ?? []).map((card) => [card.id, card]))

    const mergedCards = (section.payload.cards ?? []).map((card) => mergeCard(card, savedCards.get(card.id)))
    const extraCards = (saved?.payload?.cards ?? []).filter((card) => !(section.payload.cards ?? []).some((defaultCard) => defaultCard.id === card.id))

    return {
      ...section,
      ...saved,
      payload: {
        cards: [...mergedCards, ...extraCards],
      },
    }
  })
}

function getTodayInputValue() {
  return new Intl.DateTimeFormat('sv-SE', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Minsk',
    year: 'numeric',
  }).format(new Date())
}

function getSubstationKey(device: Pick<DeviceOption, 'substationCode' | 'substationName'>) {
  return device.substationCode ?? device.substationName ?? 'Без подстанции'
}

function createEmptyStatisticValues(metricCards: MetricCard[]): DailyStatisticValues {
  return Object.fromEntries(metricCards.map((card) => [card.id, '']))
}

function mergeStatisticValues(savedValues: Partial<DailyStatisticValues> | undefined, metricCards: MetricCard[]): DailyStatisticValues {
  const baseValues = createEmptyStatisticValues(metricCards)

  return Object.fromEntries(metricCards.map((card) => [
    card.id,
    savedValues?.[card.id] ?? savedValues?.[legacyMetricAliases[card.id]] ?? baseValues[card.id] ?? '',
  ]))
}

function createDailyStatisticRow(device: DeviceOption, metricCards: MetricCard[]): DailyStatisticRow {
  const substationCode = getSubstationKey(device)

  return {
    deviceId: device.id,
    deviceName: device.name,
    deviceType: device.type,
    inventoryNumber: device.inventoryNumber,
    status: device.status,
    substationCode,
    substationName: device.substationName ?? substationCode,
    values: createEmptyStatisticValues(metricCards),
  }
}

function mergeDailyStatistics(devices: DeviceOption[], savedPayload: DailyStatisticsPayload | null, metricCards: MetricCard[] = defaultDeviceCards): DailyStatisticsPayload {
  const savedRows = new Map((savedPayload?.rows ?? []).flatMap((row) => [
    [row.deviceId, row],
    [row.inventoryNumber, row],
  ]))

  return {
    reportDate: savedPayload?.reportDate ?? getTodayInputValue(),
    rows: devices.map((device) => {
      const savedRow = savedRows.get(device.id) ?? savedRows.get(device.inventoryNumber)
      const baseRow = createDailyStatisticRow(device, metricCards)

      return {
        ...baseRow,
        values: mergeStatisticValues(savedRow?.values, metricCards),
      }
    }),
  }
}

function fetchDailyReport(reportDate: string) {
  return apiFetch<DailyReportResponse>(`/daily-reports/${reportDate}`)
}

function saveDailyReport(report: DailyStatisticsPayload) {
  return apiFetch<DailyReportResponse>(`/daily-reports/${report.reportDate}`, {
    method: 'PUT',
    json: report,
  })
}

function getNumberValue(value: string | undefined) {
  const normalized = (value ?? '').replace(',', '.').trim()
  if (!normalized) return Number.NaN
  return Number(normalized)
}

function getThresholdCards(sections: ConfigSection[]) {
  return getSectionForTab(sections, 'devices').payload.cards ?? defaultDeviceCards
}

function getCriticalReportCount(rows: DailyStatisticRow[], thresholdCards: MetricCard[]) {
  const limits = new Map(thresholdCards.map((card) => [card.id, {
    direction: card.criticalDirection ?? 'above',
    limit: getNumberValue(card.values.critical),
  }]))
  return rows.filter((row) => thresholdCards.some((card) => {
    const value = getNumberValue(row.values[card.id])
    const rule = limits.get(card.id)
    if (!rule) return false
    return Number.isFinite(value)
      && Number.isFinite(rule.limit)
      && (rule.direction === 'below' ? value <= rule.limit : value >= rule.limit)
  })).length
}

function getCompletionStatus(cards: MetricCard[]): CompletionStatus {
  const fields = cards.flatMap((card) => [
    card.values.min,
    card.values.average,
    card.values.max,
    card.values.critical,
  ])
  const filled = fields.filter((value) => value.trim()).length

  if (filled === fields.length) return 'ready'
  if (filled > 0) return 'in-progress'
  return 'draft'
}

export function ConfigurationsPage() {
  const { user } = useAuth()
  const canEdit = user?.position === 'Администратор' || user?.position === 'Инженер'
  const canFillReports = user?.position === 'Администратор' || user?.position === 'Инженер' || user?.position === 'Диспетчер'
  const [activeMode, setActiveMode] = useState<ConfigurationMode>('thresholds')
  const [activeTab, setActiveTab] = useState<SettingsTabId>('devices')
  const [activeReportSubstation, setActiveReportSubstation] = useState('')
  const [sections, setSections] = useState<ConfigSection[]>(defaultSections)
  const [savedSectionsSnapshot, setSavedSectionsSnapshot] = useState<ConfigSection[]>(defaultSections)
  const [devices, setDevices] = useState<DeviceOption[]>(defaultDevices)
  const [dailyStatistics, setDailyStatistics] = useState<DailyStatisticsPayload>(() => mergeDailyStatistics(defaultDevices, null))
  const [isThresholdEditMode, setThresholdEditMode] = useState(false)
  const [isLoading, setLoading] = useState(true)
  const [isDevicesLoading, setDevicesLoading] = useState(true)
  const [isSaving, setSaving] = useState(false)
  const [isSavingReport, setSavingReport] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const activeSection = useMemo(() => getSectionForTab(sections, activeTab), [activeTab, sections])
  const thresholdCards = useMemo(() => getThresholdCards(sections), [sections])
  const reportSubstations = useMemo(() => (
    Array.from(new Map(dailyStatistics.rows.map((row) => [
      row.substationCode,
      { code: row.substationCode, name: row.substationName },
    ])).values())
  ), [dailyStatistics.rows])
  const activeReportRows = useMemo(() => (
    dailyStatistics.rows.filter((row) => row.substationCode === activeReportSubstation)
  ), [activeReportSubstation, dailyStatistics.rows])
  const reportSummary = useMemo(() => {
    const filledRows = dailyStatistics.rows.filter((row) => (
      thresholdCards.some((card) => row.values[card.id]?.trim())
    )).length

    return {
      critical: getCriticalReportCount(dailyStatistics.rows, thresholdCards),
      filledRows,
      totalRows: dailyStatistics.rows.length,
    }
  }, [dailyStatistics.rows, thresholdCards])

  const loadSections = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const savedSections = await apiFetch<ConfigSection[]>('/configuration-data')
      const mergedSections = mergeSections(savedSections)
      setSections(mergedSections)
      setSavedSectionsSnapshot(mergedSections)
      return mergedSections
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить настройки статистики')
      return defaultSections
    } finally {
      setLoading(false)
    }
  }, [])

  const loadDevices = useCallback((metricCards: MetricCard[] = defaultDeviceCards) => {
    setDevicesLoading(true)

    apiFetch<DeviceOption[]>('/devices')
      .then((loadedDevices) => {
        const tractionDevices = loadedDevices.filter((device) => getSubstationKey(device).startsWith('ТП №'))
        const nextDevices = tractionDevices.length > 0 ? tractionDevices : defaultDevices
        setDevices(nextDevices)
        setDailyStatistics((current) => mergeDailyStatistics(nextDevices, current, metricCards))
        void fetchDailyReport(getTodayInputValue())
          .then((report) => setDailyStatistics(mergeDailyStatistics(nextDevices, report, metricCards)))
          .catch(() => undefined)
        setActiveReportSubstation((current) => current || getSubstationKey(nextDevices[0]))
      })
      .catch(() => {
        setDevices(defaultDevices)
        setDailyStatistics((current) => mergeDailyStatistics(defaultDevices, current, metricCards))
        setActiveReportSubstation((current) => current || getSubstationKey(defaultDevices[0]))
      })
      .finally(() => setDevicesLoading(false))
  }, [])

  useEffect(() => {
    setDailyStatistics((current) => mergeDailyStatistics(devices, current, thresholdCards))
  }, [devices, thresholdCards])

  useEffect(() => {
    void loadSections().then((loadedSections) => {
      loadDevices(getThresholdCards(loadedSections))
    })
  }, [loadDevices, loadSections])

  useEffect(() => {
    if (!activeReportSubstation && reportSubstations[0]) {
      setActiveReportSubstation(reportSubstations[0].code)
    }
  }, [activeReportSubstation, reportSubstations])

  function updateCardValue(cardId: string, field: keyof MetricValues, value: string) {
    setSections((current) => current.map((section) => {
      if (section.id !== activeSection.id) return section

      const cards = (section.payload.cards ?? []).map((card) => (
        card.id === cardId
          ? { ...card, values: { ...card.values, [field]: value } }
          : card
      ))

      return {
        ...section,
        completionStatus: getCompletionStatus(cards),
        payload: { cards },
      }
    }))
  }

  function updateCardMeta(cardId: string, patch: Partial<Pick<MetricCard, 'description' | 'metricName' | 'title' | 'unit'>>) {
    setSections((current) => current.map((section) => {
      if (section.id !== activeSection.id) return section

      const cards = (section.payload.cards ?? []).map((card) => (
        card.id === cardId ? { ...card, ...patch } : card
      ))

      return {
        ...section,
        completionStatus: getCompletionStatus(cards),
        payload: { cards },
      }
    }))
  }

  function addMetricCard() {
    if (!isThresholdEditMode) return

    const prefix = activeTab === 'devices' ? 'device' : 'substation'
    const nextIndex = (activeSection.payload.cards ?? []).length + 1
    const card = createMetricCard(
      `${prefix}-custom-${Date.now()}`,
      `Новый показатель ${nextIndex}`,
      'Описание показателя и сценарии использования в аналитике',
      'показатель',
      '',
      '',
      '',
      '',
      '',
      `${prefix === 'device' ? 'dv' : 'tp'}.metrics.custom_${nextIndex}`,
      activeTab === 'devices' ? 'avg/max' : 'sum/avg',
      '5m',
      '>= critical',
    )

    setSections((current) => current.map((section) => (
      section.id === activeSection.id
        ? {
          ...section,
          completionStatus: 'in-progress',
          payload: { cards: [...(section.payload.cards ?? []), card] },
        }
        : section
    )))
  }

  function removeMetricCard(cardId: string) {
    if (!isThresholdEditMode) return

    setSections((current) => current.map((section) => {
      if (section.id !== activeSection.id) return section
      const cards = (section.payload.cards ?? []).filter((card) => card.id !== cardId)

      return {
        ...section,
        completionStatus: getCompletionStatus(cards),
        payload: { cards },
      }
    }))
  }

  async function saveSections() {
    setSaving(true)
    setError('')
    setMessage('')

    const sectionsToSave = sections.map((section) => ({
      ...section,
      completionStatus: getCompletionStatus(section.payload.cards ?? []),
    }))

    try {
      await apiFetch('/configuration-data', {
        method: 'PUT',
        json: { sections: sectionsToSave },
      })
      setMessage('Настройки сохранены')
      setSections(sectionsToSave)
      setSavedSectionsSnapshot(sectionsToSave)
      setThresholdEditMode(false)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось сохранить настройки')
    } finally {
      setSaving(false)
    }
  }

  function cancelThresholdEditing() {
    setSections(savedSectionsSnapshot)
    setThresholdEditMode(false)
    setMessage('')
    setError('')
  }

  function updateDailyStatisticValue(deviceId: string, field: string, value: string) {
    setDailyStatistics((current) => ({
      ...current,
      rows: current.rows.map((row) => (
        row.deviceId === deviceId
          ? { ...row, values: { ...row.values, [field]: value } }
          : row
      )),
    }))
  }

  function handleReportDateChange(reportDate: string) {
    setDailyStatistics({ ...mergeDailyStatistics(devices, null, thresholdCards), reportDate })

    void fetchDailyReport(reportDate)
      .then((report) => setDailyStatistics(mergeDailyStatistics(devices, report, thresholdCards)))
      .catch(() => undefined)
  }

  function fillTestReport() {
    try {
      const ranges = thresholdCards.map((card) => ({ card, min: getNumberValue(card.values.min), max: getNumberValue(card.values.max) }))
      if (ranges.some(({ min, max }) => !Number.isFinite(min) || !Number.isFinite(max) || min > max)) {
        throw new Error('Задайте корректные минимумы и максимумы всех показателей')
      }
      setDailyStatistics((current) => ({ ...current, rows: current.rows.map((row) => ({ ...row,
        values: Object.fromEntries(ranges.map(({ card, min, max }) => [card.id, String(Math.min(max, Math.max(min, Math.round((min + Math.random() * (max - min)) * 100) / 100)))])),
      })) }))
      setError(''); setMessage('Тестовые значения заполнены. Сохраните отчет за день.')
    } catch (error) { setError(error instanceof Error ? error.message : 'Не удалось заполнить отчет') }
  }

  async function fillTestHistory() {
    setSavingReport(true); setError(''); setMessage('')
    try {
      const result = await apiFetch<{ created: number; skipped: number; incidents: number }>('/daily-reports/test-data', { method: 'POST', json: { endDate: dailyStatistics.reportDate } })
      invalidateReportData()
      const report = await fetchDailyReport(dailyStatistics.reportDate)
      setDailyStatistics(mergeDailyStatistics(devices, report, thresholdCards))
      setMessage(`Создано отчетов: ${result.created}. Уже существовали: ${result.skipped}. Тестовых инцидентов: ${result.incidents}. Период: 14 дней до выбранной даты включительно.`)
    } catch (error) { setError(error instanceof Error ? error.message : 'Не удалось заполнить историю') }
    finally { setSavingReport(false) }
  }

  async function saveDailyStatistics() {
    setSavingReport(true)
    setError('')
    setMessage('')

    try {
      const savedReport = await saveDailyReport(dailyStatistics)
      setDailyStatistics(mergeDailyStatistics(devices, savedReport, thresholdCards))
      setMessage('Отчетные данные сохранены')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось сохранить отчетные данные')
    } finally {
      setSavingReport(false)
    }
  }

  return (
    <PageContainer className="configuration-settings-page">
      <header className="configuration-settings-header">
        <h1>Конфигурации</h1>
        <p>Настройки метрик для расчета статистики, рисков, телеметрии и прогноза</p>
      </header>

      <div className="configuration-mode-tabs" role="tablist" aria-label="Раздел конфигураций">
        {[...configurationModes, ...(user?.position === 'Администратор' ? [{ id: 'analysis-schedule' as const, label: 'Расписание анализа' }] : [])].map((mode) => (
          <button
            aria-selected={activeMode === mode.id}
            className={activeMode === mode.id ? 'configuration-mode-tabs__button configuration-mode-tabs__button--active' : 'configuration-mode-tabs__button'}
            key={mode.id}
            onClick={() => setActiveMode(mode.id)}
            role="tab"
            type="button"
          >
            {mode.label}
          </button>
        ))}
      </div>

      {activeMode === 'thresholds' ? (
        <div className="configuration-settings-tabs" role="tablist" aria-label="Тип настроек статистики">
          {settingsTabs.map((tab) => (
            <button
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? 'configuration-settings-tabs__button configuration-settings-tabs__button--active' : 'configuration-settings-tabs__button'}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      {message ? <div className="configuration-settings-message">{message}</div> : null}
      {error ? <div className="configuration-settings-error">{error}</div> : null}
      {isLoading ? <div className="configuration-settings-message">Загрузка настроек...</div> : null}

      {activeMode === 'thresholds' ? (
        <>
          <div className="configuration-metrics-toolbar">
            <div>
              <strong>{activeSection.title}</strong>
              <span>
                {isThresholdEditMode
                  ? 'Изменяйте показатели, которые нужно собирать с устройств и учитывать в аналитике.'
                  : 'Просмотр показателей, которые собираются с устройств и учитываются в аналитике.'}
              </span>
            </div>
            <div className="configuration-metrics-toolbar__actions">
              {isThresholdEditMode ? (
                <>
                  <button disabled={!canEdit} onClick={addMetricCard} type="button">Добавить показатель</button>
                  <button className="configuration-metrics-toolbar__secondary" disabled={isSaving} onClick={cancelThresholdEditing} type="button">
                    Отмена
                  </button>
                </>
              ) : (
                <button disabled={!canEdit} onClick={() => setThresholdEditMode(true)} type="button">Редактировать</button>
              )}
            </div>
          </div>
          <section className="configuration-metrics-grid" aria-label={activeSection.title}>
            {(activeSection.payload.cards ?? []).map((card) => (
              <MetricSettingsCard
                canEdit={canEdit && isThresholdEditMode}
                card={card}
                key={card.id}
                onChange={updateCardValue}
                onMetaChange={updateCardMeta}
                onRemove={removeMetricCard}
              />
            ))}
          </section>
        </>
      ) : activeMode === 'analysis-schedule' ? <AnalysisScheduleSettings /> : (
        <DailyStatisticsPanel
          activeRows={activeReportRows}
          activeSubstation={activeReportSubstation}
          canEdit={canFillReports && !isSavingReport}
          criticalCount={reportSummary.critical}
          filledRows={reportSummary.filledRows}
          isDevicesLoading={isDevicesLoading}
          metrics={thresholdCards}
          testActions={user?.position === 'Администратор' ? <>
            <button disabled={isSavingReport || isDevicesLoading} onClick={fillTestReport} type="button">Заполнить тестовыми данными</button>
            <button disabled={isSavingReport || isDevicesLoading} onClick={fillTestHistory} type="button">{isSavingReport ? 'Заполнение…' : 'Заполнить БД за 14 дней'}</button>
          </> : null}
          onChange={updateDailyStatisticValue}
          onDateChange={handleReportDateChange}
          onSave={saveDailyStatistics}
          onSubstationChange={setActiveReportSubstation}
          reportDate={dailyStatistics.reportDate}
          substations={reportSubstations}
          totalRows={reportSummary.totalRows}
        />
      )}

      <footer className="configuration-settings-footer">
        {activeMode === 'thresholds' && isThresholdEditMode ? (
          <button className="configuration-settings-save" disabled={!canEdit || isSaving} onClick={saveSections} type="button">
            {isSaving ? 'Сохранение...' : 'Сохранить настройки'}
          </button>
        ) : activeMode === 'daily-statistics' ? (
          <button className="configuration-settings-save" disabled={!canFillReports || isSavingReport} onClick={saveDailyStatistics} type="button">
            {isSavingReport ? 'Сохранение...' : 'Сохранить отчетность'}
          </button>
        ) : null}
      </footer>
    </PageContainer>
  )
}

type DailyStatisticsPanelProps = {
  testActions: import('react').ReactNode
  activeRows: DailyStatisticRow[]
  activeSubstation: string
  canEdit: boolean
  criticalCount: number
  filledRows: number
  isDevicesLoading: boolean
  metrics: MetricCard[]
  onChange: (deviceId: string, field: string, value: string) => void
  onDateChange: (reportDate: string) => void
  onSave: () => void
  onSubstationChange: (substation: string) => void
  reportDate: string
  substations: Array<{ code: string; name: string }>
  totalRows: number
}

function DailyStatisticsPanel({
  testActions,
  activeRows,
  activeSubstation,
  canEdit,
  criticalCount,
  filledRows,
  isDevicesLoading,
  metrics,
  onChange,
  onDateChange,
  onSave,
  onSubstationChange,
  reportDate,
  substations,
  totalRows,
}: DailyStatisticsPanelProps) {
  return (
    <section className="configuration-daily-report" aria-label="Ежедневная отчетность по устройствам">
      <header className="configuration-daily-report__head">
        <div>
          <span>Диспетчерская смена</span>
          <h2>Ввод данных по устройствам</h2>
          <p>В конце рабочего дня заполните фактические параметры устройств. Эти данные сохраняются как основа для статистики и сравнения с порогами.</p>
        </div>
        <label>
          <span>Дата отчета</span>
          <input disabled={!canEdit} onChange={(event) => onDateChange(event.target.value)} type="date" value={reportDate} />
        </label>
      </header>

      <div className="configuration-report-summary">
        <article>
          <span>Устройств в отчете</span>
          <strong>{totalRows}</strong>
        </article>
        <article>
          <span>Заполнено</span>
          <strong>{filledRows}</strong>
        </article>
        <article>
          <span>Критические отклонения</span>
          <strong>{criticalCount}</strong>
        </article>
      </div>

      <div className="configuration-report-substations" role="tablist" aria-label="Подстанции отчетности">
        {substations.map((substation) => (
          <button
            aria-selected={activeSubstation === substation.code}
            className={activeSubstation === substation.code ? 'is-active' : ''}
            key={substation.code}
            onClick={() => onSubstationChange(substation.code)}
            role="tab"
            type="button"
          >
            <strong>{substation.code}</strong>
            <span>{substation.name}</span>
          </button>
        ))}
      </div>

      <div className="configuration-report-table-wrap">
        <table className="configuration-report-table">
          <thead>
            <tr>
              <th>Устройство</th>
              <th>Тип</th>
              {metrics.map((metric) => (
                <th key={metric.id}>{metric.metricName || metric.title}{metric.unit ? `, ${metric.unit}` : ''}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activeRows.map((row) => (
              <tr key={row.deviceId}>
                <td>
                  <strong>{row.deviceName}</strong>
                  <span>{row.inventoryNumber}</span>
                </td>
                <td>{row.deviceType}</td>
                {metrics.map((metric) => (
                  <ReportInput canEdit={canEdit} field={metric.id} key={metric.id} onChange={onChange} row={row} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {isDevicesLoading ? <div className="configuration-report-empty">Загрузка устройств...</div> : null}
        {!isDevicesLoading && activeRows.length === 0 ? <div className="configuration-report-empty">В выбранной подстанции нет устройств.</div> : null}
      </div>

      <p className="configuration-test-data-hint">Тестовая история создаётся по сохранённым порогам за 14 дней до выбранной даты включительно. Существующие отчёты сохраняются.</p>
      <div className="configuration-daily-report__actions">
        {testActions}
        <button disabled={!canEdit} onClick={onSave} type="button">
          Сохранить отчет за день
        </button>
      </div>
    </section>
  )
}

function ReportInput({
  canEdit,
  field,
  inputMode = 'decimal',
  onChange,
  placeholder,
  row,
}: {
  canEdit: boolean
  field: string
  inputMode?: 'decimal' | 'numeric' | 'text'
  onChange: (deviceId: string, field: string, value: string) => void
  placeholder?: string
  row: DailyStatisticRow
}) {
  return (
    <td>
      <input
        disabled={!canEdit}
        inputMode={inputMode}
        onChange={(event) => onChange(row.deviceId, field, event.target.value)}
        placeholder={placeholder}
        value={row.values[field] ?? ''}
      />
    </td>
  )
}

type MetricSettingsCardProps = {
  canEdit: boolean
  card: MetricCard
  onChange: (cardId: string, field: keyof MetricValues, value: string) => void
  onMetaChange: (cardId: string, patch: Partial<Pick<MetricCard, 'description' | 'metricName' | 'title' | 'unit'>>) => void
  onRemove: (cardId: string) => void
}

function MetricSettingsCard({ canEdit, card, onChange, onMetaChange, onRemove }: MetricSettingsCardProps) {
  const rows: Array<{ field: keyof MetricValues; label: string }> = [
    { field: 'min', label: `Минимальная ${card.metricName}` },
    { field: 'average', label: `Средняя ${card.metricName}` },
    { field: 'max', label: `Максимальная ${card.metricName}` },
    { field: 'critical', label: `Критическая ${card.metricName}` },
  ]

  return (
    <article className={canEdit ? 'configuration-metric-card is-editing' : 'configuration-metric-card'}>
      <header className="configuration-metric-card__header">
        <span className="configuration-metric-card__icon">
          <img alt="" src={lockIcon} />
        </span>
        {canEdit ? (
          <>
            <input
              onChange={(event) => onMetaChange(card.id, { title: event.currentTarget.value })}
              value={card.title}
            />
            <button onClick={() => onRemove(card.id)} title="Удалить показатель" type="button">×</button>
          </>
        ) : (
          <strong>{card.title}</strong>
        )}
      </header>

      {canEdit ? (
        <>
          <label className="configuration-metric-meta">
            <span>Описание</span>
            <input
              onChange={(event) => onMetaChange(card.id, { description: event.currentTarget.value })}
              value={card.description}
            />
          </label>

          <div className="configuration-metric-meta-grid">
            <label className="configuration-metric-meta">
              <span>Название в отчете</span>
              <input
                onChange={(event) => onMetaChange(card.id, { metricName: event.currentTarget.value })}
                value={card.metricName}
              />
            </label>
            <label className="configuration-metric-meta">
              <span>Ед. изм.</span>
              <input
                onChange={(event) => onMetaChange(card.id, { unit: event.currentTarget.value })}
                value={card.unit}
              />
            </label>
          </div>
        </>
      ) : (
        <div className="configuration-metric-card__summary">
          <p>{card.description}</p>
          <dl>
            <div>
              <dt>В отчете</dt>
              <dd>{card.metricName}</dd>
            </div>
            <div>
              <dt>Ед. изм.</dt>
              <dd>{card.unit || '—'}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="configuration-metric-card__body">
        {rows.map((row) => (
          <label className={canEdit ? 'configuration-metric-row' : 'configuration-metric-row configuration-metric-row--readonly'} key={row.field}>
            <span>{row.label}</span>
            <span className="configuration-metric-row__control">
              {canEdit ? (
                <input
                  inputMode="decimal"
                  onChange={(event) => onChange(card.id, row.field, event.target.value)}
                  value={card.values[row.field]}
                />
              ) : (
                <strong>{card.values[row.field] || '—'}</strong>
              )}
              <em>{card.unit}</em>
            </span>
          </label>
        ))}
      </div>
    </article>
  )
}
