import { ChevronDown, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type EventsFiltersProps = {
  device: string
  period: string
  query: string
  setDevice: (value: string) => void
  setPeriod: (value: string) => void
  setQuery: (value: string) => void
  setType: (value: string) => void
  setUser: (value: string) => void
  type: string
  user: string
}

type FilterOption = {
  label: string
  value: string
}

const periodOptions: FilterOption[] = [
  { label: 'За сегодня', value: 'today' },
  { label: 'Последние 7 дней', value: '7d' },
  { label: 'Последние 30 дней', value: '30d' },
  { label: 'За всё время', value: 'all' },
]

const typeOptions: FilterOption[] = [
  { label: 'Все', value: 'Все' },
  { label: 'Авария', value: 'Авария' },
  { label: 'Связь', value: 'Связь' },
]

const deviceOptions: FilterOption[] = [
  { label: 'Все устройства', value: 'all' },
  { label: 'ТП №3', value: 'ТП №3' },
  { label: 'ТП №5', value: 'ТП №5' },
  { label: 'ТП №8', value: 'ТП №8' },
  { label: 'ТП №7', value: 'ТП №7' },
  { label: 'ТП №6', value: 'ТП №6' },
]

const userOptions: FilterOption[] = [
  { label: 'Все пользователи', value: 'all' },
  { label: 'Администратор', value: 'Администратор' },
  { label: 'Диспетчер', value: 'Диспетчер' },
  { label: 'Система мониторинга', value: 'Система мониторинга' },
]

function EventsFilterSelect({
  label,
  onChange,
  options,
  value,
}: {
  label: string
  onChange: (value: string) => void
  options: FilterOption[]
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
    <div className="events-filter-field" ref={rootRef}>
      <span>{label}</span>
      <button
        aria-expanded={isOpen}
        className={isOpen ? 'events-filter-select events-filter-select--open' : 'events-filter-select'}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <em>{selectedLabel}</em>
        <ChevronDown aria-hidden="true" size={16} strokeWidth={2} />
      </button>

      {isOpen ? (
        <div className="events-filter-menu">
          {options.map((option) => (
            <button
              className={option.value === value ? 'events-filter-menu__option events-filter-menu__option--active' : 'events-filter-menu__option'}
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

export function EventsFilters({
  device,
  period,
  query,
  setDevice,
  setPeriod,
  setQuery,
  setType,
  setUser,
  type,
  user,
}: EventsFiltersProps) {
  return (
    <section className="events-filters">
      <div className="events-filters__title">Фильтры и поиск</div>

      <div className="events-filters__grid">
        <EventsFilterSelect label="Период" onChange={setPeriod} options={periodOptions} value={period} />
        <EventsFilterSelect label="Тип событий" onChange={setType} options={typeOptions} value={type} />
        <EventsFilterSelect label="Устройство" onChange={setDevice} options={deviceOptions} value={device} />
        <EventsFilterSelect label="Пользователь" onChange={setUser} options={userOptions} value={user} />
      </div>

      <label className="events-filter-search">
        <span>Поиск по тексту события</span>
        <div className="events-filter-search__control">
          <Search aria-hidden="true" size={18} strokeWidth={2} />
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Введите текст для поиска..."
            type="search"
            value={query}
          />
        </div>
      </label>
    </section>
  )
}
