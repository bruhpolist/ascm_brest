import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch } from '../../../shared/api/http'
import type { MqttAnalysis, SavedAiReport, MqttAiStatus, MqttAiJob } from '../model/types'
import type { LocationWeather } from '../model/use-location-weather'
import { AiReportView } from './ai-report-view'

export function AiPanel({ analysis, options, report, status, statusError, onQueued, weather, coLocated, onCoLocated }: {
  analysis: MqttAnalysis; options: { period: string; topic?: string; forecastMinutes: number };
  report: SavedAiReport | null; status: MqttAiStatus | null; statusError: string | null; onQueued: () => void;
  weather: LocationWeather | null; coLocated: boolean; onCoLocated: (value: boolean) => void;
}) {
  const { user } = useAuth()
  const canEditSchedule = user?.position === 'Администратор' || user?.position === 'Инженер'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const [includeWeather, setIncludeWeather] = useState(true)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const pending = status?.job?.status === 'queued' || status?.job?.status === 'running'
  const newer = report && (report.outdated || analysis.metrics.some(m => m.lastAt && Date.parse(m.lastAt) > Date.parse(report.sourceLastAt)))
  const weatherChanged = report && weather && includeWeather && (!report.result.weatherSource || report.result.weatherSource.time !== weather.time || report.result.weatherSource.coLocated !== coLocated)
  async function run() {
    const request = new AbortController(); controller.current = request
    setLoading(true); setError('')
    try {
      await apiFetch<{ job: MqttAiJob }>('/mqtt/analytics/ai', { method: 'POST', json: { ...options, allowExternalProcessing: true,
        ...(weather && includeWeather ? { weatherLocation: { latitude: weather.latitude, longitude: weather.longitude, coLocated } } : {}),
      }, signal: request.signal })
      if (!request.signal.aborted) onQueued()
    } catch (cause) { if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : 'Не удалось получить ИИ-анализ') }
    finally { if (!request.signal.aborted) setLoading(false) }
  }
  async function saveSchedule(change: { enabled?: boolean; weatherLocation?: { latitude: number; longitude: number; coLocated: boolean } | null }) {
    setError('')
    try { await apiFetch('/mqtt/analytics/ai/schedule', { method: 'PUT', json: change }); onQueued() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось сохранить расписание') }
  }
  return <section id="mqtt-ai-analysis" className="mqtt-analysis-panel mqtt-ai-panel">
    <div className="mqtt-analysis-heading"><div><h2><Sparkles size={19} /> ИИ-диагностика и рекомендации</h2><p>Разбор всех показателей, совместных симптомов, возможных причин и следующих действий</p></div>
      <button className="statistics-button statistics-button--primary" disabled={loading || pending || !consent || !analysis.aiConfigured || !analysis.metrics.some(m => m.sampleCount)} type="button" onClick={() => { void run() }}><Sparkles size={16} />{loading ? 'Ставим в очередь…' : pending ? 'Анализ выполняется в фоне' : 'Выполнить ИИ-анализ'}</button></div>
    <div className="mqtt-ai-schedule"><div><strong>Фоновый анализ каждые 3 часа</strong>
      <p>00:00 · 03:00 · 06:00 · 09:00 · 12:00 · 15:00 · 18:00 · 21:00 · Europe/Minsk</p>
      <p>{status?.schedule.enabled ? `Включён. Следующий запуск: ${status.schedule.nextRunAt ? new Date(status.schedule.nextRunAt).toLocaleString('ru-RU', { timeZone: 'Europe/Minsk' }) : '—'}` : status ? 'Плановый анализ выключен.' : 'Проверяем расписание…'} Анализируются все MQTT-показатели за сутки.</p>
      <p>Сводки автоматически передаются в {analysis.aiDestination}. Готовый отчёт обновится здесь без блокирования интерфейса.</p>
      <p>{status?.schedule.weatherConfigured ? 'Для фонового погодного анализа сохранено местоположение.' : 'Местоположение для фоновой погоды не задано: плановый анализ пока учитывает только MQTT.'}</p>
    </div>{canEditSchedule && <div className="mqtt-ai-schedule__actions">{status && <button className="statistics-button statistics-button--secondary" type="button" onClick={() => { void saveSchedule({ enabled: !status.schedule.enabled }) }}>{status.schedule.enabled ? 'Выключить расписание' : 'Включить расписание'}</button>}
      {weather && <button className="statistics-button statistics-button--secondary" type="button" onClick={() => { void saveSchedule({ weatherLocation: { latitude: weather.latitude, longitude: weather.longitude, coLocated } }) }}>Использовать это место для фоновой погоды</button>}
      {status?.schedule.weatherConfigured && <button className="statistics-button statistics-button--secondary" type="button" onClick={() => { void saveSchedule({ weatherLocation: null }) }}>Убрать фоновую погоду</button>}
    </div>}</div>
    {pending && <div className="mqtt-ai-job-status" role="status"><Sparkles size={18} /><div><strong>{status?.job?.status === 'queued' ? 'Анализ поставлен в очередь' : 'ИИ выполняет фоновый анализ'}</strong><p>Можно менять вкладки или закрыть страницу. Последний готовый отчёт остаётся доступен; новый появится после завершения.</p></div></div>}
    {status?.job?.status === 'failed' && <p className="mqtt-alert" role="alert">Последний анализ не выполнен: {status.job.error}. Можно запустить его повторно.</p>}
    {statusError && <p className="mqtt-alert" role="alert">Не удалось получить статус фонового анализа: {statusError}</p>}
    {weather && <div className="mqtt-ai-weather-options"><label><input type="checkbox" checked={includeWeather} disabled={loading} onChange={event => setIncludeWeather(event.target.checked)} />Учитывать текущую погоду и её прогноз</label>
      {includeWeather && <label><input type="checkbox" checked={coLocated} disabled={loading} onChange={event => onCoLocated(event.target.checked)} />Местоположение браузера соответствует месту установки приборов</label>}
      {includeWeather && !coLocated && <p>Влияние погоды будет рассмотрено как условный сценарий: местоположение приборов не подтверждено.</p>}</div>}
    {analysis.aiConfigured && <label className="mqtt-analysis-consent"><input type="checkbox" checked={consent} disabled={loading} onChange={event => setConsent(event.target.checked)} />Разрешаю передать в {analysis.aiDestination} сводку MQTT, последние точки истории, идентификаторы приборов, пороги, состояния и прогнозы{weather && includeWeather ? ', а также метеоданные и признак совпадения места установки' : ''}. Сырые payload, координаты и секреты подключения в ИИ не передаются.</label>}
    {!analysis.aiConfigured && <p className="mqtt-analysis-note">ИИ-сервис не настроен на сервере. Статистика и линейные прогнозы доступны независимо от ИИ.</p>}
    {error && <p className="mqtt-alert" role="alert">{error}</p>}
    {report ? <>
      <div className="mqtt-ai-report-meta"><span>Анализ от {new Date(report.createdAt).toLocaleString('ru-RU')}</span><span>Модель: {report.model}</span>{report.result.weatherSource && <span>С погодой · {report.result.weatherSource.coLocated ? 'место установки подтверждено пользователем' : 'условное влияние'}</span>}</div>
      {(newer || weatherChanged) && <p className="mqtt-ai-outdated">После формирования отчёта изменились данные, пороги или погодный контекст. Выводы относятся к указанному снимку. Следующий плановый запуск обновит их; более свежий анализ можно запустить вручную.</p>}
      <AiReportView report={report.result} metrics={analysis.metrics} />
    </> : <p className="mqtt-analysis-note">Запустите анализ, чтобы получить диагностические карточки, оценку каждого показателя и доступные прогнозы ИИ.</p>}
    <p className="mqtt-analysis-note">Возможные причины — гипотезы для проверки. ИИ-анализ не создаёт команды управления оборудованием.</p>
  </section>
}
