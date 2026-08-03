import { CalendarDays, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

export type LogsFilterOption = {
  value: string
  label: string
}

function formatDateValue(date: Date) {
  return date.toISOString().slice(0, 10)
}

function getPeriodRange(period: string) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dateTo = formatDateValue(today)

  if (period === 'today') {
    return { dateFrom: dateTo, dateTo }
  }

  if (period === '7d') {
    const dateFrom = new Date(today)
    dateFrom.setDate(today.getDate() - 6)
    return { dateFrom: formatDateValue(dateFrom), dateTo }
  }

  if (period === '30d') {
    const dateFrom = new Date(today)
    dateFrom.setDate(today.getDate() - 29)
    return { dateFrom: formatDateValue(dateFrom), dateTo }
  }

  return { dateFrom: '', dateTo: '' }
}

type LogsFiltersProps = {
  dateFrom: string
  dateTo: string
  eventType: string
  eventOptions: LogsFilterOption[]
  object: string
  objectOptions: LogsFilterOption[]
  onDateFromChange: (value: string) => void
  onDateToChange: (value: string) => void
  onEventTypeChange: (value: string) => void
  onObjectChange: (value: string) => void
  onPeriodChange: (value: string) => void
  onUserChange: (value: string) => void
  period: string
  periodOptions: LogsFilterOption[]
  user: string
  userOptions: LogsFilterOption[]
}

function CustomSelect({
  label,
  onChange,
  options,
  value,
}: {
  label: string
  onChange: (value: string) => void
  options: LogsFilterOption[]
  value: string
}) {
  const [isOpen, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const selectedLabel = options.find((option) => option.value === value)?.label ?? options[0]?.label ?? ''

  useEffect(() => {
    if (!isOpen) return undefined

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  return (
    <div className="logs-filter-field" ref={rootRef}>
      <span>{label}</span>
      <button
        aria-expanded={isOpen}
        className={isOpen ? 'logs-filter-select logs-filter-select--open' : 'logs-filter-select'}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <em>{selectedLabel}</em>
        <ChevronDown aria-hidden="true" size={16} strokeWidth={2} />
      </button>

      {isOpen ? (
        <div className="logs-filter-menu">
          {options.map((option) => (
            <button
              className={option.value === value ? 'logs-filter-menu__option logs-filter-menu__option--active' : 'logs-filter-menu__option'}
              key={option.value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function DateField({
  label,
  onChange,
  value,
}: {
  label: string
  onChange: (value: string) => void
  value: string
}) {
  return (
    <div className="logs-filter-field">
      <span>{label}</span>
      <div className="logs-filter-date">
        <CalendarDays aria-hidden="true" size={16} strokeWidth={2} />
        <input onChange={(event) => onChange(event.target.value)} type="date" value={value} />
      </div>
    </div>
  )
}

export function LogsFilters({
  dateFrom,
  dateTo,
  eventType,
  eventOptions,
  object,
  objectOptions,
  onDateFromChange,
  onDateToChange,
  onEventTypeChange,
  onObjectChange,
  onPeriodChange,
  onUserChange,
  period,
  periodOptions,
  user,
  userOptions,
}: LogsFiltersProps) {
  function handlePeriodChange(value: string) {
    const range = getPeriodRange(value)
    onPeriodChange(value)
    onDateFromChange(range.dateFrom)
    onDateToChange(range.dateTo)
  }

  return (
    <section className="logs-filters">
      <div className="logs-filters__title">Фильтры</div>
      <div className="logs-filters__grid">
        <CustomSelect label="Период" onChange={handlePeriodChange} options={periodOptions} value={period} />
        <DateField label="Дата от" onChange={onDateFromChange} value={dateFrom} />
        <DateField label="Дата до" onChange={onDateToChange} value={dateTo} />
        <CustomSelect label="Пользователь" onChange={onUserChange} options={userOptions} value={user} />
        <CustomSelect label="Тип события" onChange={onEventTypeChange} options={eventOptions} value={eventType} />
        <CustomSelect label="Объект" onChange={onObjectChange} options={objectOptions} value={object} />
      </div>
    </section>
  )
}
