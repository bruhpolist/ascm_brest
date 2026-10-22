import './mqtt-configurations.css'
import { CustomSelect } from '../../../shared/ui/custom-select'
// Независимая MQTT-копия страницы configurations/ui/configurations-page.tsx:
// скопированы структура страницы и карточки настроек; исходник не изменяется.
import { useState } from 'react'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch } from '../../../shared/api/http'
import { PageContainer } from '../../../shared/ui/page-container'
import lockIcon from '../../../assets/figma/configuration-lock.svg'
import { useMqttResource } from '../../mqtt-telemetry/model/use-mqtt-resource'
import type { MqttMetricSetting } from '../../mqtt-telemetry/api/mqtt'
import { displayReceivedTime } from '../../mqtt-telemetry/model/message-view'

type Draft = { min: string; max: string; critical: string; criticalDirection: 'above' | 'below' }
const id = (row: MqttMetricSetting) => `${row.topic}\0${row.key}`
const draftFor = (row: MqttMetricSetting): Draft => ({ min: row.min?.toString() ?? '', max: row.max?.toString() ?? '',
  critical: row.critical?.toString() ?? '', criticalDirection: row.criticalDirection })
function numberOrNull(value: string) {
  if (!value.trim()) return null
  const number = Number(value.trim().replace(',', '.'))
  if (!Number.isFinite(number)) throw new Error('Введите конечные числовые значения')
  return number
}

export function MqttConfigurationsPage() {
  const { user } = useAuth()
  const canEdit = user?.position === 'Администратор' || user?.position === 'Инженер'
  const [version, setVersion] = useState(0)
  const { data, error: loadError } = useMqttResource<{ metrics: MqttMetricSetting[] }>('/mqtt/settings', version)
  const [editing, setEditing] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const metrics = data?.metrics ?? []
  function change(row: MqttMetricSetting, field: keyof Draft, value: string) {
    setDrafts((previous) => ({ ...previous, [id(row)]: { ...(previous[id(row)] ?? draftFor(row)), [field]: value } }))
  }
  async function save() {
    setError(''); setMessage(''); setSaving(true)
    try {
      const settings = metrics.map((row) => {
        const draft = drafts[id(row)] ?? draftFor(row)
        const min = numberOrNull(draft.min), max = numberOrNull(draft.max)
        if (min !== null && max !== null && min >= max) throw new Error(`${row.label}: минимум должен быть меньше максимума`)
        return { topic: row.topic, key: row.key, min, max, critical: numberOrNull(draft.critical), criticalDirection: draft.criticalDirection }
      })
      await apiFetch('/mqtt/settings', { method: 'PUT', json: { metrics: settings } })
      setDrafts({}); setEditing(false); setVersion((value) => value + 1); setMessage('Настройки MQTT сохранены')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось сохранить настройки') }
    finally { setSaving(false) }
  }
  return <PageContainer className="configuration-settings-page mqtt-configurations-page">
    <header className="configuration-settings-header"><h1>Конфигурации MQTT</h1>
      <p>Диапазоны графиков и критические значения показателей устройств MQTT</p></header>
    <div className="configuration-metrics-toolbar"><div><strong>Показателей: {metrics.length}</strong>
      <span>Настройки задаются отдельно для каждого устройства. Пустой критический порог отключает проверку.</span></div>
      <div className="configuration-metrics-toolbar__actions">{editing
        ? <button disabled={saving} type="button" onClick={() => { setEditing(false); setDrafts({}); setError('') }}>Отмена</button>
        : <button disabled={!canEdit || !data || !!loadError} type="button" onClick={() => { setEditing(true); setMessage('') }}>Редактировать</button>}</div></div>
    {message && <div className="configuration-settings-message" role="status">{message}</div>}
    {(error || loadError) && <div className="configuration-settings-error" role="alert">{error || loadError}</div>}
    {!data && !loadError && <div className="configuration-settings-message">Загрузка показателей MQTT…</div>}
    <section className="configuration-metrics-grid" aria-label="Пороги MQTT">
      {metrics.map((row) => {
        const draft = drafts[id(row)] ?? draftFor(row)
        return <article key={id(row)} className={`configuration-metric-card ${editing ? 'is-editing' : ''}`}>
          <header className="configuration-metric-card__header"><span className="configuration-metric-card__icon"><img alt="" src={lockIcon} /></span>
            <strong>{row.label}{row.unit && ` (${row.unit})`}</strong></header>
          <div className="configuration-metric-card__summary"><p>{row.deviceName} · {row.topic}</p>
            <dl><div><dt>Последнее значение</dt><dd>{row.currentValue ?? '—'} {row.unit}</dd></div>
              <div><dt>Получено</dt><dd>{displayReceivedTime(row.updatedAt)}</dd></div></dl>
            {row.retained && <p>Последнее сообщение сохранено брокером; свежесть измерения не подтверждена.</p>}</div>
          <div className="configuration-metric-card__body">
            {(['min', 'max', 'critical'] as const).map((field) => <label className={`configuration-metric-row ${editing ? '' : 'configuration-metric-row--readonly'}`} key={field}>
              <span>{field === 'min' ? 'Минимум графика' : field === 'max' ? 'Максимум графика' : 'Критический показатель'}</span>
              <span className="configuration-metric-row__control">{editing
                ? <input inputMode="decimal" aria-label={`${row.topic}: ${row.label}, ${field}`} disabled={saving} value={draft[field]} onChange={(event) => change(row, field, event.target.value)} />
                : <strong>{draft[field] || 'Не задано'}</strong>}<em>{row.unit}</em></span></label>)}
            <CustomSelect className="mqtt-critical-direction" label="Критическая ситуация" disabled={!editing || saving} value={draft.criticalDirection} onChange={value => change(row, 'criticalDirection', value)} options={[{ value: 'above', label: 'Значение ≥ порога' }, { value: 'below', label: 'Значение ≤ порога' }]} />
          </div></article>
      })}
    </section>
    {data && !metrics.length && <p>Показатели появятся после получения данных от MQTT-устройств.</p>}
    <footer className="configuration-settings-footer">{editing && <button className="configuration-settings-save" disabled={!canEdit || saving} onClick={() => { void save() }} type="button">
      {saving ? 'Сохранение…' : 'Сохранить настройки MQTT'}</button>}</footer>
  </PageContainer>
}
