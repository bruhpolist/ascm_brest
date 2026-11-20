import { useEffect, useState } from 'react'
import { apiFetch } from '../../../shared/api/http'

type Schedule = { enabled: boolean; hours: number[] }
export function AnalysisScheduleSettings() {
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => { apiFetch<Schedule>('/analytics/analysis-schedule').then(setSchedule).catch((error: Error) => setMessage(error.message)) }, [])
  async function save() {
    setBusy(true); setMessage('')
    try {
      setSchedule(await apiFetch<Schedule>('/analytics/analysis-schedule', { method: 'PUT', json: schedule }))
      setMessage('Расписание сохранено')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Не удалось сохранить расписание') }
    finally { setBusy(false) }
  }
  return <section className="analysis-schedule-settings">
    <h2>Расписание анализа</h2>
    <p>Выберите часы автоматического анализа. Часовой пояс: Минск (UTC+3).</p>
    {schedule ? <>
      <label><input type="checkbox" checked={schedule.enabled} onChange={(event) => setSchedule({ ...schedule, enabled: event.target.checked })} /> Автоматический анализ</label>
      <fieldset disabled={busy}><legend>Время запуска</legend><div className="analysis-schedule-settings__hours">
        {Array.from({ length: 24 }, (_, hour) => <label key={hour}>
          <input type="checkbox" checked={schedule.hours.includes(hour)} onChange={(event) => setSchedule({ ...schedule,
            hours: event.target.checked ? [...schedule.hours, hour].sort((a, b) => a - b) : schedule.hours.filter((value) => value !== hour),
          })} /> {String(hour).padStart(2, '0')}:00
        </label>)}
      </div></fieldset>
      {!schedule.hours.length ? <p role="alert">Выберите хотя бы один час</p> : null}
      <button type="button" disabled={busy || !schedule.hours.length} onClick={save}>{busy ? 'Сохранение…' : 'Сохранить расписание'}</button>
    </> : null}
    {message ? <p role="status">{message}</p> : null}
  </section>
}
