import { useState } from 'react'
import { Activity, AlertTriangle, Clock3, Database, RefreshCw, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useMqttResource } from '../../../pages/mqtt-telemetry/model/use-mqtt-resource'
import type { DevicesResponse } from '../../../pages/mqtt-telemetry/api/mqtt'
import type { MqttAnalysis } from '../model/types'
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
  const [metricId, setMetricId] = useState('')
  const [version, setVersion] = useState(0)
  const options = { period, forecastMinutes: horizon, ...(topic ? { topic } : {}) }
  const query = new URLSearchParams({ period, forecastMinutes: String(horizon), ...(topic ? { topic } : {}) })
  const { data: analysis, error, isLoading } = useMqttResource<MqttAnalysis>(`/mqtt/analytics?${query}`, version, true, true)
  const { data: devices } = useMqttResource<DevicesResponse>('/mqtt/devices', version)
  const metrics = analysis?.metrics ?? []
  const chosen = metrics.find(m => `${m.topic}/${m.key}` === metricId)
    ?? metrics.find(m => ['pressure', 'temperature', 'water', 'distance'].includes(m.key) && m.sampleCount) ?? metrics[0]
  const warnings = metrics.flatMap(metric => metric.warnings.map(warning => ({ ...warning, metric })))
  return <section className="mqtt-page mqtt-analysis-page" aria-label="Аналитика MQTT">
    <header className="mqtt-header"><div><div className="mqtt-eyebrow"><Activity size={15} /> РЕАЛЬНЫЕ ДАННЫЕ СТЕНДА</div>
      <h1>Аналитика MQTT</h1><p>История измерений, краткосрочные прогнозы, предупреждения и ИИ-рекомендации</p></div>
      <button className="mqtt-button" type="button" onClick={() => setVersion(v => v + 1)}><RefreshCw size={16} />Обновить</button></header>
    <div className="mqtt-analysis-filters">
      <label>История<select value={period} onChange={event => setPeriod(event.target.value as typeof period)}><option value="hour">Последний час</option><option value="day">Последние сутки</option><option value="week">Последняя неделя</option></select></label>
      <label>Устройство<select value={topic} onChange={event => setTopic(event.target.value)}><option value="">Все устройства</option>{devices?.devices.map(device => <option key={device.topic} value={device.topic}>{device.name} · {device.deviceId}</option>)}</select></label>
      <label>Горизонт прогноза<select value={horizon} onChange={event => setHorizon(Number(event.target.value))}><option value="15">До 15 минут</option><option value="30">До 30 минут</option><option value="60">До 1 часа</option></select></label>
      {isLoading && <span role="status">Обновляем анализ…</span>}
    </div>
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
        <label>Показатель<select value={chosen ? `${chosen.topic}/${chosen.key}` : ''} onChange={event => setMetricId(event.target.value)}>{metrics.map(metric => <option key={`${metric.topic}/${metric.key}`} value={`${metric.topic}/${metric.key}`}>{metric.label} · {metric.topic.split('/').at(-1)}</option>)}</select></label></div>
        {chosen ? <>
          <div className="mqtt-analysis-facts"><span>Последнее: <strong>{format(chosen.lastValue)} {chosen.unit}</strong></span>
            <span>Мин.: {format(chosen.min)} · Среднее: {format(chosen.average)} · Макс.: {format(chosen.max)}</span>
            <span>Публикаций: {chosen.sampleCount} · Типичный интервал: {chosen.cadenceSeconds === null ? 'не определён' : `${format(chosen.cadenceSeconds, 1)} с`}</span>
            <span>Получено: {chosen.lastAt ? new Date(chosen.lastAt).toLocaleString('ru-RU') : 'нет данных за период'}</span>
            <Link to={`/mqtt-telemetry/devices/${encodeURIComponent(chosen.topic)}`}>Открыть устройство</Link></div>
          {chosen.cumulative && <p className="mqtt-analysis-note">Накопленный счётчик. Средняя скорость изменения последнего непрерывного участка: {format(chosen.ratePerHour)} {chosen.unit || 'ед. источника'}/ч. Это не подтверждение утечки или неисправности.</p>}
          {!chosen.unit && <p className="mqtt-analysis-note">Единица и шкала источника не подтверждены. Пороги нормы автоматически не назначаются.</p>}
          {chosen.forecast.reason && <p className="mqtt-analysis-note">Прогноз не строится: {chosen.forecast.reason}</p>}
          <ForecastChart metric={chosen} />
        </> : <p className="mqtt-analysis-note">Ожидаем распознанные показатели устройств MQTT.</p>}
      </section>
      <section className="mqtt-analysis-panel"><h2><AlertTriangle size={19} /> Предупреждения по данным</h2>
        <p className="mqtt-analysis-note">Проверки порогов, задержек и разрывов выполняются по измерениям независимо от ИИ.</p>
        {warnings.length ? <div className="mqtt-analysis-warning-grid">{warnings.map(warning => <article className={`mqtt-analysis-warning mqtt-analysis-warning--${warning.severity}`} key={`${warning.metric.topic}/${warning.metric.key}/${warning.code}`}>
          <strong>{warning.metric.label} · {warning.metric.topic.split('/').at(-1)}</strong><p>{warning.message}</p>
          <Link to={`/mqtt-telemetry/devices/${encodeURIComponent(warning.metric.topic)}`}>Открыть устройство</Link></article>)}</div>
          : <p className="mqtt-analysis-note">По доступным данным выбранного периода предупреждений не обнаружено. Это не подтверждение исправности всех приборов.</p>}
      </section>
      {analysis.period === period && (analysis.topic ?? '') === topic && analysis.forecastMinutes === horizon && <AiPanel key={query.toString()} analysis={analysis} options={options} />}
    </div>}
  </section>
}
