import { ChevronLeft, ChevronRight } from 'lucide-react'

type DatePickerCalendarProps = {
  onChange: (value: string) => void
  value: string
}

const weekDays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

function formatDateValue(date: Date) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function getMonthTitle(date: Date) {
  return new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function buildMonthDays(monthDate: Date) {
  const firstDay = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1)
  const startOffset = (firstDay.getDay() + 6) % 7
  const startDate = new Date(firstDay)
  startDate.setDate(firstDay.getDate() - startOffset)

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(startDate)
    date.setDate(startDate.getDate() + index)
    return date
  })
}

export function DatePickerCalendar({ onChange, value }: DatePickerCalendarProps) {
  const today = startOfDay(new Date())
  const visibleMonths = [startOfDay(new Date()), addMonths(new Date(), 1)]

  return (
    <div className="date-picker-calendar">
      {visibleMonths.map((month) => (
        <section className="date-picker-calendar__month" key={`${month.getFullYear()}-${month.getMonth()}`}>
          <header>
            <strong>{getMonthTitle(month)}</strong>
            <div>
              <button aria-label="Предыдущий месяц" disabled type="button">
                <ChevronLeft aria-hidden="true" size={16} strokeWidth={2} />
              </button>
              <button aria-label="Следующий месяц" disabled type="button">
                <ChevronRight aria-hidden="true" size={16} strokeWidth={2} />
              </button>
            </div>
          </header>

          <div className="date-picker-calendar__weekdays">
            {weekDays.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="date-picker-calendar__days">
            {buildMonthDays(month).map((date) => {
              const dateValue = formatDateValue(date)
              const isOutside = date.getMonth() !== month.getMonth()
              const isDisabled = startOfDay(date) < today

              return (
                <button
                  className={[
                    dateValue === value ? 'date-picker-calendar__day date-picker-calendar__day--active' : 'date-picker-calendar__day',
                    isOutside ? 'date-picker-calendar__day--muted' : '',
                    isDisabled ? 'date-picker-calendar__day--disabled' : '',
                  ].filter(Boolean).join(' ')}
                  disabled={isDisabled}
                  key={date.toISOString()}
                  onClick={() => onChange(dateValue)}
                  type="button"
                >
                  {new Intl.DateTimeFormat('ru-RU', { day: '2-digit' }).format(date)}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
