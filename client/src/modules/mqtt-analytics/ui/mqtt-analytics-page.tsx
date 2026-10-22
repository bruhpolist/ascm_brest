import { useEffect, useState } from 'react'
import { CustomSelect } from '../../../shared/ui/custom-select'
import { useLocationWeather } from '../model/use-location-weather'
import { MqttWeather } from './mqtt-weather'
import { Activity, AlertTriangle, Clock3, Database, RefreshCw, TrendingUp, CloudSun } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useMqttResource } from '../../../pages/mqtt-telemetry/model/use-mqtt-resource'
import type { DevicesResponse } from '../../../pages/mqtt-telemetry/api/mqtt'
import type { MqttAnalysis, MqttAiStatus } from '../model/types'
import { AnalysisSummaryCard } from './analysis-summary-card'
import { ForecastChart } from './forecast-chart'
import { AiPanel } from './ai-panel'
import '../../../pages/mqtt-telemetry/ui/mqtt-telemetry.css'
import './mqtt-analytics.css'

const format = (value: number | null, digits = 3) => value === null ? '—' : value.toLocaleString('ru-RU', { maximumFractionDigits: digits })
export function MqttAnalyticsPage() {
  const [period, setPeriod] = useState<'hour' | 'day' | 'week'>('day')
  const [topic, setTopic] = useState('')
  const [horizon, setHorizon] = useState(60)
  const [metricKey, setMetricKey] = useState('')
  const [source, setSource] = useState('')
  const [tab, setTab] = useState<'overview' | 'weather'>('overview')
  const weather = useLocationWeather()
  const [coLocated, setCoLocated] = useState(false)
  const [statusVersion, setStatusVersion] = useState(0)
  const [version, setVersion] = useState(0)
  const options = { period, forecastMinutes: horizon, ...(topic ? { topic } : {}) }
  const query = new URLSearchParams({ period, forecastMinutes: String(horizon), ...(topic ? { topic } : {}) })
  const { data: analysis, error, isLoading } = useMqttResource<MqttAnalysis>(`/mqtt/analytics?${query}`, version, tab === 'overview', true)
  const { data: devices } = useMqttResource<DevicesResponse>('/mqtt/devices', version, tab === 'overview')
  const { data: aiStatus, error: aiStatusError } = useMqttResource<MqttAiStatus>(`/mqtt/analytics/ai/status?${query}`, version + statusVersion)
  const pending = aiStatus?.job?.status === 'queued' || aiStatus?.job?.status === 'running'
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(() => setStatusVersion(value => value + 1), 10000)
    return () => clearInterval(timer)
  }, [pending])
  const metrics = analysis?.metrics ?? []
  const metricOptions = [...new Map(metrics.map(metric => [metric.key, { value: metric.key, label: metric.label.replace(/\s*\(единица источника\)/g, '') }])).values()]
  const selectedKey = metricOptions.some(option => option.value === metricKey) ? metricKey
    : (metrics.find(m => ['pressure', 'temperature', 'water', 'distance'].includes(m.key) && m.sampleCount) ?? metrics[0])?.key ?? ''
  const sources = metrics.filter(metric => metric.key === selectedKey)
  const chosen = sources.find(metric => metric.topic === source) ?? sources.find(metric => metric.sampleCount) ?? sources[0]
  const warnings = metrics.flatMap(metric => metric.warnings.map(warning => ({ ...warning, metric })))
  const scope = query.toString()
  const completed = aiStatus?.report ?? null
  const latest = analysis?.aiLatest ?? null
  const currentScope = analysis?.period === period && (analysis?.topic ?? '') === topic && analysis?.forecastMinutes === horizon
  const report = currentScope ? completed && completed.id !== latest?.id && (!latest || Date.parse(completed.createdAt) >= Date.parse(latest.createdAt)) ? completed : latest : null
  const aiPanel = analysis && currentScope ? <AiPanel key={scope} analysis={analysis} options={options} report={report}
    status={aiStatus} statusError={aiStatusError} onQueued={() => setVersion(v => v + 1)} weather={weather.weather} coLocated={coLocated} onCoLocated={setCoLocated} /> : null
  return <section className="mqtt-page mqtt-analysis-page statistics-dashboard" aria-label="Аналитика MQTT">
    <header className="statistics-page-header"><div>
      <h1>Аналитика MQTT</h1><p>История измерений, краткосрочные прогнозы, предупреждения и ИИ-рекомендации</p></div>
      <button className="statistics-button statistics-button--secondary" type="button" onClick={() => setVersion(v => v + 1)}><RefreshCw size={16} />Обновить</button></header>
    <nav className="statistics-tabs" aria-label="Разделы аналитики MQTT">{([{ id: 'overview', label: 'Обзор', icon: Activity }, { id: 'weather', label: 'Метеоданные', icon: CloudSun }] as const).map(({ id, label, icon: Icon }) =>
      <button key={id} type="button" className={`statistics-tabs__button${tab === id ? ' statistics-tabs__button--active' : ''}`} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}><Icon size={18} />{label}</button>)}</nav>
    {tab === 'weather' ? <MqttWeather state={weather} report={report} metrics={metrics} aiPanel={aiPanel} /> : <>
    <div className="mqtt-analysis-filters">
      <CustomSelect label="История" value={period} onChange={setPeriod} options={[{ value: 'hour', label: 'Последний час' }, { value: 'day', label: 'Последние сутки' }, { value: 'week', label: 'Последняя неделя' }]} />
      <CustomSelect label="Устройство" value={topic} onChange={setTopic} options={[{ value: '', label: 'Все устройства' }, ...(devices?.devices ?? []).map(device => ({ value: device.topic, label: `${device.name} · ${device.deviceId}` }))]} />
      <CustomSelect label="Горизонт прогноза" value={String(horizon)} onChange={value => setHorizon(Number(value))} options={[{ value: '15', label: 'До 15 минут' }, { value: '30', label: 'До 30 минут' }, { value: '60', label: 'До 1 часа' }]} />
      {isLoading && <span role="status">Обновляем анализ…</span>}
    </div>
    <MqttWeather state={weather} compact />
    {error && <p className="mqtt-alert" role="alert">{error}{analysis ? ' Показана предыдущая сводка.' : ''}</p>}
    {!analysis && !error && <p role="status">Загружаем историю MQTT…</p>}
    {analysis && <div aria-busy={isLoading} className={isLoading ? 'mqtt-analysis-loading' : ''}>
      <div className="mqtt-analysis-summary-grid">
        <AnalysisSummaryCard label="Обычных публикаций" value={analysis.counts.ordinary} hint={`Retained исключены: ${analysis.counts.retained}`} icon={Database} />
        <AnalysisSummaryCard label="Рядов с измерениями" value={metrics.filter(m => m.sampleCount).length} hint={`Доступно показателей: ${metrics.length}`} icon={Activity} tone="green" />
        <AnalysisSummaryCard label="Критических показателей" value={metrics.filter(m => m.warnings.some(w => w.code === 'threshold' && w.severity === 'critical')).length} hint="По настроенным критическим порогам" icon={AlertTriangle} tone="red" />
        <AnalysisSummaryCard label="Устаревших рядов" value={metrics.filter(m => m.stale).length} hint="Относительно наблюдаемой периодичности" icon={Clock3} tone="amber" />
      </div>
      <p className="mqtt-analysis-note">Период: {new Date(analysis.from).toLocaleString('ru-RU')} — {new Date(analysis.to).toLocaleString('ru-RU')}.
        Только обычные публикации; время приёма не подтверждает время физического измерения. Обновление по событиям MQTT.</p>
      <section className="mqtt-analysis-panel"><div className="mqtt-analysis-heading"><div><h2><TrendingUp size={19} /> Динамика и прогноз</h2><p>Краткосрочная линейная модель по последнему непрерывному участку истории</p></div>
        <div className="mqtt-analysis-metric-filters"><CustomSelect label="Показатель" value={selectedKey} onChange={value => { setMetricKey(value); setSource('') }} options={metricOptions} disabled={!metricOptions.length} />
          {sources.length > 1 && <CustomSelect label="Источник показателя" value={chosen?.topic ?? ''} onChange={setSource} options={sources.map(metric => ({ value: metric.topic, label: `${devices?.devices.find(device => device.topic === metric.topic)?.name ?? 'Устройство'} · ${metric.topic.split('/').at(-1)}` }))} />}</div></div>
        {chosen ? <>
          <div className="mqtt-analysis-facts"><span>Источник: {chosen.topic.split('/').at(-1)}</span><span>Последнее: <strong>{chosen.latestState ? String(chosen.latestState.value) : format(chosen.lastValue)} {chosen.unit}</strong></span>
            <span>Мин.: {format(chosen.min)} · Среднее: {format(chosen.average)} · Макс.: {format(chosen.max)}</span>
            <span>Публикаций: {chosen.sampleCount} · Типичный интервал: {chosen.cadenceSeconds === null ? 'не определён' : `${format(chosen.cadenceSeconds, 1)} с`}</span>
            <span>Получено: {chosen.lastAt ? new Date(chosen.lastAt).toLocaleString('ru-RU') : 'нет данных за период'}</span>
            <Link to={`/mqtt-telemetry/devices/${encodeURIComponent(chosen.topic)}`}>Открыть устройство</Link></div>
          {chosen.cumulative && <p className="mqtt-analysis-note">Накопленный счётчик. Средняя скорость изменения последнего непрерывного участка: {format(chosen.ratePerHour)} {chosen.unit || 'ед. источника'}/ч. Это не подтверждение утечки или неисправности.</p>}
          {!chosen.unit && <p className="mqtt-analysis-note">Единица и шкала источника не подтверждены. Пороги нормы автоматически не назначаются.</p>}
          {chosen.forecast.reason && <p className="mqtt-analysis-note">Статистический прогноз не строится: {chosen.forecast.reason}</p>}
          <ForecastChart metric={chosen} report={report} />
        </> : <p className="mqtt-analysis-note">Ожидаем распознанные показатели устройств MQTT.</p>}
      </section>
      <section className="mqtt-analysis-panel"><h2><AlertTriangle size={19} /> Предупреждения по данным</h2>
        <p className="mqtt-analysis-note">Проверки порогов, задержек и разрывов выполняются по измерениям независимо от ИИ.</p>
        {warnings.length ? <div className="mqtt-analysis-warning-grid">{warnings.map(warning => <article className={`mqtt-analysis-warning mqtt-analysis-warning--${warning.severity}`} key={`${warning.metric.topic}/${warning.metric.key}/${warning.code}`}>
          <strong>{warning.metric.label} · {warning.metric.topic.split('/').at(-1)}</strong><p>{warning.message}</p>
          <Link to={`/mqtt-telemetry/devices/${encodeURIComponent(warning.metric.topic)}`}>Открыть устройство</Link></article>)}</div>
          : <p className="mqtt-analysis-note">По доступным данным выбранного периода предупреждений не обнаружено. Это не подтверждение исправности всех приборов.</p>}
      </section>
      {aiPanel}
    </div>}
    </>}
  </section>
}
