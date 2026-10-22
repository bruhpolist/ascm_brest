import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../../../shared/api/http'
import type { MqttAnalysis, SavedAiReport } from '../model/types'

export function AiPanel({ analysis, options }: { analysis: MqttAnalysis; options: { period: string; topic?: string; forecastMinutes: number } }) {
  const [report, setReport] = useState<SavedAiReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const saved = report && report.id !== analysis.aiLatest?.id ? report : analysis.aiLatest
  const newer = saved && (saved.outdated || analysis.metrics.some(m => m.lastAt && Date.parse(m.lastAt) > Date.parse(saved.sourceLastAt)))
  async function run() {
    const request = new AbortController(); controller.current = request
    setLoading(true); setError('')
    try { setReport(await apiFetch<SavedAiReport>('/mqtt/analytics/ai', { method: 'POST', json: { ...options, allowExternalProcessing: true }, signal: request.signal })) }
    catch (cause) { if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : 'Не удалось получить ИИ-анализ') }
    finally { if (!request.signal.aborted) setLoading(false) }
  }
  return <section className="mqtt-analysis-panel">
    <div className="mqtt-analysis-heading"><div><h2><Sparkles size={19} /> ИИ-рекомендации и предупреждения</h2><p>Анализ фактической MQTT-сводки и рассчитанных прогнозов</p></div>
      <button className="statistics-button statistics-button--secondary" disabled={loading || !consent || !analysis.aiConfigured || !analysis.metrics.some(m => m.sampleCount)} type="button" onClick={() => { void run() }}>{loading ? 'ИИ анализирует…' : 'Выполнить ИИ-анализ'}</button></div>
    {analysis.aiConfigured && <label className="mqtt-analysis-consent"><input type="checkbox" checked={consent} disabled={loading} onChange={event => setConsent(event.target.checked)} />Разрешаю передать в {analysis.aiDestination} сводку MQTT: идентификаторы приборов, значения, время, пороги и прогнозы. Исходные payload и секреты подключения не передаются.</label>}
    {!analysis.aiConfigured && <p className="mqtt-analysis-note">ИИ-сервис не настроен на сервере. Статистика и линейные прогнозы доступны независимо от ИИ.</p>}
    {error && <p className="mqtt-alert" role="alert">{error}</p>}
    {saved ? <>
      <p className="mqtt-analysis-note">Сформировано: {new Date(saved.createdAt).toLocaleString('ru-RU')} · Модель: {saved.model}</p>
      {newer && <p className="mqtt-analysis-note">Данные или пороги изменились после анализа. Выполните анализ повторно для актуальных рекомендаций.</p>}
      <div className="mqtt-analysis-insight"><Sparkles size={22} /><p>{saved.result.summary}</p></div>
      {saved.result.warnings.map((warning, index) => {
        const metric = analysis.metrics.find(m => `${m.topic}/${m.key}` === warning.metricId)
        return <div className={`mqtt-analysis-warning mqtt-analysis-warning--${warning.severity}`} key={index}><strong>ИИ: {warning.severity === 'critical' ? 'критическое предупреждение' : warning.severity === 'warning' ? 'предупреждение' : 'наблюдение'}</strong><p>{warning.text}</p>
          {metric && <Link to={`/mqtt-telemetry/devices/${encodeURIComponent(metric.topic)}`}>{metric.label} · {metric.topic}</Link>}</div>
      })}
      <h3>Рекомендации</h3><ul className="mqtt-analysis-list">{saved.result.recommendations.map((text, index) => <li key={index}>{text}</li>)}</ul>
      {saved.result.limitations.length > 0 && <><h3>Ограничения анализа</h3><ul className="mqtt-analysis-list">{saved.result.limitations.map((text, index) => <li key={index}>{text}</li>)}</ul></>}
    </> : <p className="mqtt-analysis-note">ИИ-анализ запускается по кнопке и сохраняется с датой. Демонстрационные рекомендации не подставляются.</p>}
    <p className="mqtt-analysis-note">ИИ предлагает проверки и не создаёт автоматически аварии или команды управления оборудованием.</p>
  </section>
}
