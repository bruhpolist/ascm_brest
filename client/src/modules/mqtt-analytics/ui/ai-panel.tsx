import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch } from '../../../shared/api/http'
import { Modal } from '../../../shared/ui/modal'
import type { MqttAnalysis, SavedAiReport, MqttAiStatus, MqttAiJob } from '../model/types'
import type { LocationWeather } from '../model/use-location-weather'
import { AiReportView } from './ai-report-view'

export function AiPanel({ analysis, options, report, status, statusError, onQueued, weather, coLocated, onCoLocated, visible, dialog, onClose }: {
  analysis: MqttAnalysis; options: { period: string; topic?: string; forecastMinutes: number };
  report: SavedAiReport | null; status: MqttAiStatus | null; statusError: string | null; onQueued: (job?: MqttAiJob) => void;
  weather: LocationWeather | null; coLocated: boolean; onCoLocated: (value: boolean) => void;
  visible: boolean; dialog: 'run' | 'settings' | null; onClose: () => void;
}) {
  const { user } = useAuth()
  const canEditSchedule = user?.position === 'Администратор' || user?.position === 'Инженер'
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const [includeWeather, setIncludeWeather] = useState(true)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const selector = '.mqtt-ai-dialog:not(.modal-panel--closing)'
    const observer = new MutationObserver(focusDialog)
    function focusDialog() {
      const first = document.querySelector<HTMLButtonElement>(`${selector} button`)
      if (first) { first.focus(); observer.disconnect() }
    }
    observer.observe(document.body, { childList: true, subtree: true })
    focusDialog()
    function trapFocus(event: KeyboardEvent) {
      if (event.key !== 'Tab') return
      const controls = [...(document.querySelector(selector)?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), summary') ?? [])].filter(el => el.getClientRects().length > 0)
      const first = controls[0], last = controls.at(-1)
      if (event.shiftKey && document.activeElement === first && last) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last && first) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', trapFocus)
    return () => { observer.disconnect(); document.removeEventListener('keydown', trapFocus); previous?.focus() }
  }, [dialog])
  const pending = status?.job?.status === 'queued' || status?.job?.status === 'running'
  const newer = report && (report.outdated || analysis.metrics.some(m => m.lastAt && Date.parse(m.lastAt) > Date.parse(report.sourceLastAt)))
  const weatherChanged = report?.result.weatherSource && weather && (report.result.weatherSource.time !== weather.time || report.result.weatherSource.coLocated !== coLocated)
  async function run() {
    const request = new AbortController(); controller.current = request
    setLoading(true); setError('')
    try {
      const response = await apiFetch<{ job: MqttAiJob }>('/mqtt/analytics/ai', { method: 'POST', json: { ...options, allowExternalProcessing: true,
        ...(weather && includeWeather ? { weatherLocation: { latitude: weather.latitude, longitude: weather.longitude, coLocated } } : {}),
      }, signal: request.signal })
      if (!request.signal.aborted) { onQueued(response.job); onClose() }
    } catch (cause) { if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : 'Не удалось запустить анализ. Повторите попытку.') }
    finally { if (!request.signal.aborted) setLoading(false) }
  }
  async function saveSchedule(change: { enabled?: boolean; weatherLocation?: { latitude: number; longitude: number; coLocated: boolean } | null }) {
    setSaving(true); setError('')
    try { await apiFetch('/mqtt/analytics/ai/schedule', { method: 'PUT', json: change }); onQueued() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось сохранить расписание') }
    finally { setSaving(false) }
  }
  const diagnosticsHeader = <>
      <div className="mqtt-analysis-heading"><div><h2><Sparkles size={19} />Диагностика системы</h2><p>Факты, возможные причины и план проверки по выбранному периоду.</p></div></div>
      {pending && <div className="mqtt-ai-job-status" role="status"><Sparkles size={18} /><div><strong>Анализ №{status?.job?.id}: {status?.job?.status === 'queued' ? 'в очереди' : 'выполняется'}</strong><p>Работа продолжается в фоне. Готовый отчёт появится автоматически.</p></div></div>}
      {status?.job?.status === 'failed' && <p className="mqtt-alert" role="alert">Анализ №{status.job.id} не завершён: {status.job.error} Запустите его повторно.</p>}
      {statusError && <p className="mqtt-alert" role="alert">Не удалось обновить статус: {statusError}</p>}
      {report && <>
        <div className="mqtt-ai-report-meta"><strong>Последний готовый отчёт · {new Date(report.createdAt).toLocaleString('ru-RU')}</strong><span>{report.result.weatherSource ? 'С учётом погоды' : 'Данные MQTT'}</span></div>
        {(newer || weatherChanged) && <p className="mqtt-ai-outdated">После отчёта изменились данные, пороги или погодный контекст. Для свежей оценки запустите новый анализ.</p>}
        {!!report.result.validationNotes?.length && <p className="mqtt-analysis-note">Некоторые части анализа недоступны. Подробности — в разделе «Что не удалось оценить» в конце отчёта.</p>}
      </>}
    </>
  return <>
    {visible && <div id="mqtt-ai-analysis" className="mqtt-ai-report">
      {report ? <AiReportView key={report.id} report={report.result} metrics={analysis.metrics} intro={diagnosticsHeader} footer={<details className="mqtt-ai-details"><summary>Об отчёте</summary><p>Модель: {report.model}. Возможные причины требуют проверки. Команды управления оборудованием не создаются.</p></details>} />
        : <section className="mqtt-analysis-panel">{diagnosticsHeader}<div className="mqtt-ai-empty"><Sparkles size={28} /><h3>{pending ? 'Готовим первый отчёт' : 'Диагностика пока не выполнялась'}</h3><p>{pending ? 'Можно продолжать работу с графиками и метеоданными.' : 'Нажмите «Запустить анализ». ИИ рассмотрит показатели, пороги и историю выбранного периода.'}</p></div></section>}
    </div>}
    <Modal isOpen={dialog === 'run'} onClose={onClose} title="Новый ИИ-анализ" className="mqtt-ai-dialog">
      <div className="mqtt-ai-dialog__body">
        <p>Будет создан новый отчёт по выбранному периоду {options.topic ? 'для выбранного устройства' : 'для всех устройств'}. Прогноз для графика всегда рассчитывается по истории за последние 24 часа. Анализ выполняется в фоне, интерфейс остаётся доступным.</p>
        {weather ? <fieldset><legend>Погодный контекст</legend><label><input type="checkbox" checked={includeWeather} onChange={e => setIncludeWeather(e.target.checked)} />Учитывать погоду и её прогноз</label>
          {includeWeather && <label><input type="checkbox" checked={coLocated} onChange={e => onCoLocated(e.target.checked)} />Местоположение соответствует месту установки приборов</label>}
          {includeWeather && !coLocated && <p className="mqtt-analysis-note">Влияние погоды будет рассмотрено как условный сценарий.</p>}</fieldset> : <p className="mqtt-analysis-note">Чтобы учесть погоду, сначала определите местоположение в разделе «Метеоданные».</p>}
        <label className="mqtt-analysis-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />Разрешаю передать сводку данных в ИИ-сервис.</label>
        <details className="mqtt-ai-details"><summary>Какие данные передаются</summary><p>Получатель: {analysis.aiDestination}. Передаются сводка MQTT, история, идентификаторы приборов, пороги, состояния и прогнозы{weather && includeWeather ? ', метеоданные и признак совпадения места установки' : ''}. Сырые payload, координаты и секреты подключения не передаются.</p></details>
        {!analysis.aiConfigured && <p className="mqtt-alert">ИИ-сервис не настроен на сервере.</p>}
        {error && <p className="mqtt-alert" role="alert">{error}</p>}
        <div className="mqtt-ai-dialog__actions"><button className="statistics-button statistics-button--secondary" onClick={onClose} type="button">Отмена</button><button className="statistics-button statistics-button--primary" disabled={loading || pending || !consent || !analysis.aiConfigured || !analysis.metrics.some(m => m.sampleCount)} onClick={() => { void run() }} type="button">{loading ? 'Ставим в очередь…' : pending ? 'Анализ уже выполняется' : 'Запустить новый анализ'}</button></div>
      </div>
    </Modal>
    <Modal isOpen={dialog === 'settings'} onClose={onClose} title="Настройки фонового анализа" className="mqtt-ai-dialog">
      <div className="mqtt-ai-dialog__body">
        <section><h3>Каждые три часа</h3><p>00:00 · 03:00 · 06:00 · 09:00 · 12:00 · 15:00 · 18:00 · 21:00 (Минск).</p><p>Все MQTT-показатели за сутки. Отчёты сохраняются автоматически.</p>
          <p><strong>{status?.schedule.enabled ? 'Расписание включено' : 'Расписание выключено'}</strong>{status?.schedule.nextRunAt && ` · Следующий запуск: ${new Date(status.schedule.nextRunAt).toLocaleString('ru-RU', { timeZone: 'Europe/Minsk' })}`}</p>
          {canEditSchedule && status && <button disabled={saving} className="statistics-button statistics-button--secondary" type="button" onClick={() => { void saveSchedule({ enabled: !status.schedule.enabled }) }}>{status.schedule.enabled ? 'Выключить расписание' : 'Включить расписание'}</button>}</section>
        <section><h3>Погода в плановом анализе</h3><p>{status?.schedule.weatherConfigured ? 'Местоположение сохранено.' : 'Место установки не задано. Плановый анализ учитывает только MQTT.'}</p>
          {canEditSchedule && <div className="mqtt-ai-dialog__actions">{weather && <button disabled={saving} className="statistics-button statistics-button--secondary" type="button" onClick={() => { void saveSchedule({ weatherLocation: { latitude: weather.latitude, longitude: weather.longitude, coLocated } }) }}>Сохранить текущее место</button>}{status?.schedule.weatherConfigured && <button disabled={saving} className="statistics-button statistics-button--secondary" type="button" onClick={() => { void saveSchedule({ weatherLocation: null }) }}>Убрать местоположение</button>}</div>}
          {weather && canEditSchedule && <label><input type="checkbox" checked={coLocated} onChange={e => onCoLocated(e.target.checked)} />Это место установки приборов</label>}</section>
        <p className="mqtt-analysis-note">Сводки автоматически передаются в {analysis.aiDestination}. Координаты используются для получения погоды и не передаются в ИИ.</p>
        {error && <p className="mqtt-alert" role="alert">{error}</p>}
      </div>
    </Modal>
  </>
}
