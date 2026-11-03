import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { WorkspaceSettings } from '../../../shared/api/profile-settings'
import { useProfileRepairs } from '../use-profile-repairs'

const dateLabel = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/Minsk',
})
function dateKey(date: Date) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Minsk' }).format(
    date,
  )
}
function offsetDay(date: Date, amount: number) {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + amount)
  return next
}
function monday() {
  const today = new Date(dateKey(new Date()) + 'T12:00:00+03:00')
  return offsetDay(today, -((today.getUTCDay() + 6) % 7))
}
export function ProfileWorkCalendar({
  settings,
}: {
  settings: WorkspaceSettings
}) {
  const navigate = useNavigate()
  const { items, loading, error, load } = useProfileRepairs()
  const [start, setStart] = useState(() => dateKey(monday()))
  const [end, setEnd] = useState(() => dateKey(offsetDay(monday(), 6)))
  const [draft, setDraft] = useState({ start, end })
  const [rangeError, setRangeError] = useState('')
  const days = useMemo(() => {
    const from = new Date(start + 'T12:00:00+03:00')
    const count =
      Math.round(
        (new Date(end + 'T12:00:00+03:00').getTime() - from.getTime()) /
          86400000,
      ) + 1
    return Array.from({ length: Math.min(14, Math.max(1, count)) }, (_, i) =>
      offsetDay(from, i),
    )
  }, [start, end])
  const inRange = items.filter((i) =>
    days.some((d) => dateLabel.format(d) === i.date),
  )
  const workDays = days.filter((d) =>
    settings.workDays.includes(d.getUTCDay() === 0 ? 7 : d.getUTCDay()),
  ).length
  function changeWeek(amount: number) {
    const next = offsetDay(new Date(start + 'T12:00:00+03:00'), amount)
    const values = { start: dateKey(next), end: dateKey(offsetDay(next, 6)) }
    setStart(values.start)
    setEnd(values.end)
    setDraft(values)
    setRangeError('')
  }
  return (
    <section className="pc-section">
      <header>
        <div className="pc-list-toolbar">
          <div>
            <h2>Мои работы и смены</h2>
            <p>
              {dateLabel.format(days[0])} — {dateLabel.format(days.at(-1)!)}.
              Рабочих дней: {workDays}, ремонтов:{' '}
              {loading || error ? '—' : inRange.length}.
            </p>
          </div>
          <div className="pc-actions">
            <button
              type="button"
              className="pc-button"
              aria-label="Предыдущая неделя"
              onClick={() => changeWeek(-7)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="pc-button"
              onClick={() => {
                const a = dateKey(monday()),
                  b = dateKey(offsetDay(monday(), 6))
                setStart(a)
                setEnd(b)
                setDraft({ start: a, end: b })
                setRangeError('')
              }}
            >
              Эта неделя
            </button>
            <button
              type="button"
              className="pc-button"
              aria-label="Следующая неделя"
              onClick={() => changeWeek(7)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </header>
      <div className="pc-section-body">
        <details className="pc-details">
          <summary>Выбрать другой период</summary>
          <form
            className="pc-range"
            onSubmit={(e) => {
              e.preventDefault()
              const diff =
                (new Date(draft.end).getTime() -
                  new Date(draft.start).getTime()) /
                86400000
              if (!Number.isFinite(diff) || diff < 0 || diff > 13) {
                setRangeError('Выберите от 1 до 14 дней, начиная с даты «С».')
                return
              }
              setStart(draft.start)
              setEnd(draft.end)
              setRangeError('')
            }}
          >
            <label className="pc-field">
              С
              <input
                required
                type="date"
                value={draft.start}
                onChange={(e) => setDraft({ ...draft, start: e.target.value })}
              />
            </label>
            <label className="pc-field">
              По
              <input
                required
                type="date"
                min={draft.start}
                value={draft.end}
                onChange={(e) => setDraft({ ...draft, end: e.target.value })}
              />
            </label>
            <button type="submit" className="pc-button">
              Показать период
            </button>
          </form>
          {rangeError ? (
            <p role="alert" className="pc-error">
              {rangeError}
            </p>
          ) : null}
        </details>
        <p className="pc-muted">
          В календаре только назначенные вам ремонты. Данные графика берутся из
          рабочих настроек.
        </p>
        {loading ? (
          <p role="status" className="pc-notice">
            Загружаем календарь…
          </p>
        ) : null}
        {error ? (
          <div className="pc-error" role="alert">
            {error}
            <button
              className="pc-button"
              type="button"
              onClick={() => {
                void load()
              }}
            >
              Повторить загрузку
            </button>
          </div>
        ) : null}
        <div className="pc-calendar">
          {days.map((day) => {
            const dayItems = items.filter(
              (i) => i.date === dateLabel.format(day),
            )
            const work = settings.workDays.includes(
              day.getUTCDay() === 0 ? 7 : day.getUTCDay(),
            )
            return (
              <article
                key={dateKey(day)}
                className={
                  dateKey(day) === dateKey(new Date())
                    ? 'pc-calendar-day pc-calendar-today'
                    : 'pc-calendar-day'
                }
              >
                <header>
                  <strong>
                    {new Intl.DateTimeFormat('ru-RU', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      timeZone: 'Europe/Minsk',
                    }).format(day)}
                  </strong>
                  {dateKey(day) === dateKey(new Date()) ? (
                    <span className="pc-badge pc-badge-blue">Сегодня</span>
                  ) : null}
                </header>
                <small>
                  {work
                    ? `Смена ${settings.shiftStart}–${settings.shiftEnd}`
                    : 'Выходной'}
                </small>
                <div>
                  {dayItems.map((i) => (
                    <button
                      type="button"
                      className="pc-calendar-repair"
                      key={i.id}
                      onClick={() =>
                        navigate(
                          '/profile?section=day&repairId=' +
                            encodeURIComponent(i.id),
                        )
                      }
                    >
                      <strong>{i.equipment}</strong>
                      <span>
                        {i.time} · {i.substation}
                      </span>
                      <span>
                        {i.status === 'completed'
                          ? 'Завершён'
                          : i.status === 'in-progress'
                            ? 'В работе'
                            : 'Запланирован'}
                      </span>
                    </button>
                  ))}
                  {!loading && !error && !dayItems.length ? (
                    <p className="pc-muted">Работы не назначены</p>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
