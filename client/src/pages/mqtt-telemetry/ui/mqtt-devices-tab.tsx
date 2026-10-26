import { CustomSelect } from '../../../shared/ui/custom-select'
import { useState, type FormEvent } from 'react'
import { CalendarRange, ChevronDown, ChevronLeft, ChevronRight, Clock3, Wind, ZoomIn, ZoomOut } from 'lucide-react'
import { MqttMetricChart } from './mqtt-metric-chart'
import { MqttDeviceCard } from './mqtt-device-card'
import { chartPresets, localDateTime, maxRangeMs, moveRange, validateRange, zoomRange, type RangeSelection, type TimeRange } from '../model/chart-range'
import type { DeviceState, TelemetryHistory } from '../api/mqtt'
import { displayReceivedTime } from '../model/message-view'
import { useMqttResource } from '../model/use-mqtt-resource'

const airQualityKeys = new Set(['co2', 'hcho', 'pm1', 'pm2_5', 'pm10', 'tvoc', 'tvoc_am319', 'vaping_index'])

export function MqttDevicesTab({ devices, loading, refreshVersion, deviceTopic }: { devices: DeviceState[]; loading: boolean; refreshVersion: number; deviceTopic?: string }) {
  const [selection, setSelection] = useState<RangeSelection>({ preset: 'hour' })
  const [topic, setTopic] = useState('')
  const selectedTopic = deviceTopic ?? topic
  const [pickerOpen, setPickerOpen] = useState(false)
  const [airQualityOpen, setAirQualityOpen] = useState(false)
  const [draftFrom, setDraftFrom] = useState(() => localDateTime(Date.now() - 3600000))
  const [draftTo, setDraftTo] = useState(() => localDateTime(Date.now()))
  const [rangeError, setRangeError] = useState<string | null>(null)
  const query = new URLSearchParams({ period: selection.range ? 'custom' : selection.preset })
  if (selection.range) { query.set('start', new Date(selection.range.from).toISOString()); query.set('end', new Date(selection.range.to).toISOString()) }
  if (selectedTopic) query.set('topic', selectedTopic)
  const { data: history, error, isLoading } = useMqttResource<TelemetryHistory>(`/mqtt/history?${query}`, refreshVersion, !selection.range, true)
  const activeRange = selection.range ?? (history ? { from: Date.parse(history.from), to: Date.parse(history.to) } : undefined)
  function selectRange(range: TimeRange) {
    setSelection({ preset: 'custom', range })
    setRangeError(null)
  }
  function applyRange(event: FormEvent) {
    event.preventDefault()
    const result = validateRange(draftFrom, draftTo)
    if (result.error) { setRangeError(result.error); return }
    if (result.range) { selectRange(result.range); setPickerOpen(false) }
  }
  function openPicker() {
    if (activeRange) { setDraftFrom(localDateTime(activeRange.from)); setDraftTo(localDateTime(activeRange.to)) }
    setRangeError(null)
    setPickerOpen((open) => !open)
  }
  const metrics = new Map<string, { key: string; label: string; unit: string }>()
  for (const device of devices.filter((item) => !selectedTopic || item.topic === selectedTopic)) for (const field of device.fields) {
    if (field.chart && typeof field.value === 'number') metrics.set(field.key, field)
  }
  for (const item of history?.series ?? []) metrics.set(item.key, item)
  const sortedMetrics = [...metrics.values()].sort((a, b) => {
    const priority = ['temperature', 'pressure', 'level_mm', 'water', 'humidity', 'distance_mm', 'distance']
    const rank = (key: string) => priority.includes(key) ? priority.indexOf(key) : 99
    return rank(a.key) - rank(b.key)
  })
  const mainMetrics = sortedMetrics.filter((metric) => !airQualityKeys.has(metric.key))
  const airQualityMetrics = sortedMetrics.filter((metric) => airQualityKeys.has(metric.key))
  // Стабильный порядок внутри групп: новые значения не переставляют карточки.
  const byName = (a: DeviceState, b: DeviceState) => a.name.localeCompare(b.name, 'ru') || a.topic.localeCompare(b.topic)
  const compactDevices = devices.filter((device) => device.fields.length <= 4).sort(byName)
  const detailedDevices = devices.filter((device) => device.fields.length > 4).sort(byName)
  return <div className="mqtt-tab-content">
    <div className="mqtt-section-title"><div><h2>Текущие показания</h2><p>Последнее полученное значение каждого показателя. Время обновления указано отдельно.</p></div>{!deviceTopic && <span className="mqtt-count">Устройств: {devices.length}</span>}</div>
    <div className={`mqtt-device-groups ${deviceTopic ? 'mqtt-device-groups--single' : ''}`}>
      {compactDevices.length > 0 && <div className="mqtt-device-grid mqtt-device-grid--compact" role="group" aria-label="Устройства с небольшим числом показателей">
        {compactDevices.map((device) => <MqttDeviceCard key={device.topic} device={device} compact showDetailsLink={!deviceTopic} />)}
      </div>}
      {detailedDevices.length > 0 && <div className="mqtt-device-grid mqtt-device-grid--detailed" role="group" aria-label="Многопараметрические устройства">
        {detailedDevices.map((device) => <MqttDeviceCard key={device.topic} device={device} compact={false} showDetailsLink={!deviceTopic} />)}
      </div>}
    </div>
    {!devices.length && <div className="mqtt-empty"><h3>{loading ? 'Загружаем устройства…' : 'Ожидаем данные устройств'}</h3><p>Устройства появятся после получения сообщений lora.</p></div>}
    <section className="mqtt-charts-section" aria-label="История показателей">
      <div className="mqtt-section-title"><div><h2>Изменение показателей</h2><p>Графики по времени получения сообщений сервером</p></div></div>
      <div className="mqtt-time-toolbar">
        <div className="mqtt-time-toolbar__top">
          <div className="mqtt-periods" aria-label="Период графиков">{chartPresets.map((preset) => <button className="mqtt-button" aria-pressed={selection.preset === preset.key} key={preset.key} type="button" onClick={() => { setSelection({ preset: preset.key }); setPickerOpen(false) }}>{preset.label}</button>)}</div>
          <button className="mqtt-button mqtt-custom-period" aria-expanded={pickerOpen} aria-pressed={selection.preset === 'custom'} type="button" onClick={openPicker}><CalendarRange size={16} />Свой период</button>
        </div>
        <div className="mqtt-time-navigation">
          <div className="mqtt-time-arrows">
            <button className="mqtt-button" aria-label="Предыдущий интервал" title="Предыдущий интервал" disabled={!activeRange || isLoading} type="button" onClick={() => { if (activeRange) setSelection({ preset: selection.preset, range: moveRange(activeRange, -1) }) }}><ChevronLeft size={18} /></button>
            <div className="mqtt-time-caption"><strong>{activeRange ? `${displayReceivedTime(new Date(activeRange.from).toISOString())} — ${displayReceivedTime(new Date(activeRange.to).toISOString())}` : 'Загрузка периода…'}</strong><span>{selection.range ? 'Архивный интервал' : 'Следим за текущим временем'} · Часовой пояс: {Intl.DateTimeFormat().resolvedOptions().timeZone}</span></div>
            <button className="mqtt-button" aria-label="Следующий интервал" title="Следующий интервал" disabled={!activeRange || !selection.range || isLoading} type="button" onClick={() => { if (activeRange) setSelection({ preset: selection.preset, range: moveRange(activeRange, 1) }) }}><ChevronRight size={18} /></button>
          </div>
          <div className="mqtt-time-actions">
            <button className="mqtt-button" title="Приблизить вдвое" aria-label="Приблизить график вдвое" disabled={!activeRange || isLoading || activeRange.to - activeRange.from <= 1000} type="button" onClick={() => { if (activeRange) selectRange(zoomRange(activeRange, 0.5)) }}><ZoomIn size={17} /></button>
            <button className="mqtt-button" title="Отдалить вдвое" aria-label="Отдалить график вдвое" disabled={!activeRange || isLoading || activeRange.to - activeRange.from >= maxRangeMs} type="button" onClick={() => { if (activeRange) selectRange(zoomRange(activeRange, 2)) }}><ZoomOut size={17} /></button>
            {selection.range && <button className="mqtt-button" type="button" onClick={() => setSelection({ preset: selection.preset === 'custom' ? 'hour' : selection.preset })}><Clock3 size={15} />{selection.preset === 'custom' ? 'Последний час' : 'К текущему моменту'}</button>}
          </div>
        </div>
        {pickerOpen && <form className="mqtt-custom-range-form" onSubmit={applyRange}>
          <label>Начало<input type="datetime-local" step="1" required aria-label="Начало периода" value={draftFrom} onChange={(event) => setDraftFrom(event.target.value)} /></label>
          <label>Конец<input type="datetime-local" step="1" required aria-label="Конец периода" value={draftTo} onChange={(event) => setDraftTo(event.target.value)} /></label>
          <button className="mqtt-button mqtt-button--primary" type="submit">Показать</button><span>Время указано в часовом поясе браузера</span>
          {rangeError && <p role="alert">{rangeError}</p>}
        </form>}
        <div className="mqtt-history-controls">{!deviceTopic && <CustomSelect label="Устройство" value={topic} onChange={setTopic} options={[{ value: '', label: 'Все устройства' }, ...devices.map(device => ({ value: device.topic, label: `${device.name} · ${device.deviceId}` }))]} />}<span className="mqtt-muted">Можно выделить нужный отрезок прямо на любом графике.</span></div>
      </div>
      {isLoading && <p className="mqtt-range-loading" role="status">Загружаем выбранный интервал…</p>}
      {error && <p className="mqtt-alert" role="alert">{error}</p>}
      {history ? <><p className="mqtt-footnote">{displayReceivedTime(history.from)} — {displayReceivedTime(history.to)}. Каждая точка — среднее за {history.bucketSeconds < 60 ? `${history.bucketSeconds} сек.` : `${history.bucketSeconds / 60} мин.`}; диапазон значений доступен при наведении, если показания менялись. Линии соединяют соседние полученные значения независимо от длительности паузы.</p>
        <div className={`mqtt-charts-grid ${isLoading ? 'mqtt-charts-grid--loading' : ''}`} aria-busy={isLoading}>{mainMetrics.map((metric) => <MqttMetricChart key={metric.key} metric={metric} history={history} devices={devices} onSelectRange={selectRange} />)}</div>
        {airQualityMetrics.length > 0 && <details className="mqtt-air-quality" open={airQualityOpen} onToggle={(event) => setAirQualityOpen(event.currentTarget.open)}>
          <summary><span className="mqtt-air-quality__icon"><Wind size={20} aria-hidden="true" /></span>
            <span className="mqtt-air-quality__heading"><strong>Качество воздуха</strong><span>CO₂, пыль, летучие соединения и другие показатели воздуха</span></span>
            <span className="mqtt-count">Графиков: {airQualityMetrics.length}</span><ChevronDown className="mqtt-air-quality__arrow" size={20} aria-hidden="true" />
          </summary>
          {airQualityOpen && <div className={`mqtt-charts-grid mqtt-air-quality__charts ${isLoading ? 'mqtt-charts-grid--loading' : ''}`} aria-busy={isLoading}>
            {airQualityMetrics.map((metric) => <MqttMetricChart key={metric.key} metric={metric} history={history} devices={devices} onSelectRange={selectRange} />)}
          </div>}
        </details>}
        {!sortedMetrics.length && <div className="mqtt-empty"><p>За этот период числовых показаний нет.</p></div>}</> : !error && <p className="mqtt-muted">Загружаем графики…</p>}
    </section>
    <details className="mqtt-data-notes"><summary>Как читать показания и историю</summary><p className="mqtt-footnote">Подключение брокера показывает состояние связи с сервером и не означает, что показания каждого устройства свежие. История накапливается с момента подключения системы. Некоторые сообщения /lora содержат Base64: для известного EM300-TH извлекаются температура, влажность и батарея, для остальных форматов доступен исходный пакет. Единицы скалярных показателей без указания в источнике не предполагаются. Сохранённое брокером сообщение может содержать старые показания; его время получения не является временем измерения. Единицы TVOC AM319 и HCHO оставлены как в декодере: режим и единицы в сообщениях не указаны.</p></details>
  </div>
}
