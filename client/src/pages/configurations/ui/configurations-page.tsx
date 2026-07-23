import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch } from '../../../shared/api/http'
import { PageContainer } from '../../../shared/ui/page-container'
import lockIcon from '../../../assets/figma/configuration-lock.svg'

type CompletionStatus = 'draft' | 'in-progress' | 'ready'

type SettingsTabId = 'devices' | 'substations'

type MetricValues = {
  min: string
  average: string
  max: string
  critical: string
}

type MetricCard = {
  description: string
  id: string
  title: string
  metricName: string
  unit: string
  values: MetricValues
}

type ConfigSectionPayload = {
  cards: MetricCard[]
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

const settingsTabs: Array<{ id: SettingsTabId; label: string }> = [
  { id: 'devices', label: 'Устройства' },
  { id: 'substations', label: 'Подстанции' },
]

const defaultDeviceCards: MetricCard[] = [
  createMetricCard('device-temperature', 'Температура (°C)', 'Для перегрева устройств, графиков, аварий и расчета риска', 'температура', '°C.', '20', '40', '90', '100'),
  createMetricCard('device-voltage', 'Напряжение (В)', 'Для контроля отклонений напряжения и графиков телеметрии', 'напряжение', 'В', '20', '40', '90', '100'),
  createMetricCard('device-current', 'Ток (А)', 'Для контроля перегрузки фидеров, графиков и аварий', 'ток', 'А', '20', '40', '90', '100'),
  createMetricCard('device-power', 'Мощность (МВт)', 'По мощности считаем нагрузку устройства и общий прогноз нагрузки', 'мощность', 'МВт', '20', '40', '90', '100'),
  createMetricCard('device-frequency', 'Частота (Гц)', 'Для контроля качества питания и отклонений от нормы', 'частота', 'Гц', '20', '40', '90', '100'),
]

const defaultSubstationCards: MetricCard[] = [
  createMetricCard('substation-total-power', 'Общая мощность (МВт)', 'Считается как сумма мощности устройств подстанции', 'общая мощность', 'МВт', '20', '40', '90', '100'),
  createMetricCard('substation-load-percent', 'Загрузка (%)', 'Считается по общей мощности и максимальной мощности подстанции', 'загрузка', '%', '20', '40', '90', '100'),
  createMetricCard('substation-average-current', 'Средний ток (А)', 'Среднее значение тока по устройствам подстанции', 'средний ток', 'А', '20', '40', '90', '100'),
  createMetricCard('substation-average-voltage', 'Среднее напряжение (В)', 'Среднее значение напряжения по устройствам подстанции', 'среднее напряжение', 'В', '20', '40', '90', '100'),
  createMetricCard('substation-max-temperature', 'Макс. температура (°C)', 'Максимальная температура среди устройств подстанции', 'максимальная температура', '°C.', '20', '40', '90', '100'),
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
): MetricCard {
  return {
    description,
    id,
    metricName,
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
    description: savedCard.description ?? defaultCard.description,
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

    return {
      ...section,
      ...saved,
      payload: {
        cards: section.payload.cards.map((card) => mergeCard(card, savedCards.get(card.id))),
      },
    }
  })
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
  const [activeTab, setActiveTab] = useState<SettingsTabId>('devices')
  const [sections, setSections] = useState<ConfigSection[]>(defaultSections)
  const [isLoading, setLoading] = useState(true)
  const [isSaving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const activeSection = useMemo(() => getSectionForTab(sections, activeTab), [activeTab, sections])

  const loadSections = useCallback(() => {
    setLoading(true)
    setError('')

    apiFetch<ConfigSection[]>('/configuration-data')
      .then((savedSections) => setSections(mergeSections(savedSections)))
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить настройки статистики')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadSections()
  }, [loadSections])

  function updateCardValue(cardId: string, field: keyof MetricValues, value: string) {
    setSections((current) => current.map((section) => {
      if (section.id !== activeSection.id) return section

      const cards = section.payload.cards.map((card) => (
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

  async function saveSections() {
    setSaving(true)
    setError('')
    setMessage('')

    const sectionsToSave = sections.map((section) => ({
      ...section,
      completionStatus: getCompletionStatus(section.payload.cards),
    }))

    try {
      await apiFetch('/configuration-data', {
        method: 'PUT',
        json: { sections: sectionsToSave },
      })
      setMessage('Настройки сохранены')
      setSections(sectionsToSave)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось сохранить настройки')
    } finally {
      setSaving(false)
    }
  }

  return (
    <PageContainer className="configuration-settings-page">
      <header className="configuration-settings-header">
        <h1>Конфигурации</h1>
        <p>Настройки метрик для расчета статистики, рисков, телеметрии и прогноза</p>
      </header>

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

      {message ? <div className="configuration-settings-message">{message}</div> : null}
      {error ? <div className="configuration-settings-error">{error}</div> : null}
      {isLoading ? <div className="configuration-settings-message">Загрузка настроек...</div> : null}

      <section className="configuration-metrics-grid" aria-label={activeSection.title}>
        {activeSection.payload.cards.map((card) => (
          <MetricSettingsCard canEdit={canEdit} card={card} key={card.id} onChange={updateCardValue} />
        ))}
      </section>

      <footer className="configuration-settings-footer">
        <button className="configuration-settings-save" disabled={!canEdit || isSaving} onClick={saveSections} type="button">
          {isSaving ? 'Сохранение...' : 'Сохранить настройки'}
        </button>
      </footer>
    </PageContainer>
  )
}

type MetricSettingsCardProps = {
  canEdit: boolean
  card: MetricCard
  onChange: (cardId: string, field: keyof MetricValues, value: string) => void
}

function MetricSettingsCard({ canEdit, card, onChange }: MetricSettingsCardProps) {
  const rows: Array<{ field: keyof MetricValues; label: string }> = [
    { field: 'min', label: `Минимальная ${card.metricName}` },
    { field: 'average', label: `Средняя ${card.metricName}` },
    { field: 'max', label: `Максимальная ${card.metricName}` },
    { field: 'critical', label: `Критическая ${card.metricName}` },
  ]

  return (
    <article className="configuration-metric-card">
      <header className="configuration-metric-card__header">
        <span className="configuration-metric-card__icon">
          <img alt="" src={lockIcon} />
        </span>
        <h2>{card.title}</h2>
      </header>

      <div className="configuration-metric-card__description">{card.description}</div>

      <div className="configuration-metric-card__body">
        {rows.map((row) => (
          <label className="configuration-metric-row" key={row.field}>
            <span>{row.label}</span>
            <span className="configuration-metric-row__control">
              <input
                disabled={!canEdit}
                inputMode="decimal"
                onChange={(event) => onChange(card.id, row.field, event.target.value)}
                value={card.values[row.field]}
              />
              <em>{card.unit}</em>
            </span>
          </label>
        ))}
      </div>
    </article>
  )
}
