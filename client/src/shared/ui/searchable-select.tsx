import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'

type SearchableSelectProps = {
  label: string
  onChange: (value: string) => void
  options: string[]
  placeholder: string
  value: string
}

export function SearchableSelect({ label, onChange, options, placeholder, value }: SearchableSelectProps) {
  const [isOpen, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLLabelElement | null>(null)
  const filteredOptions = useMemo(
    () => options.filter((option) => option.toLowerCase().includes(query.trim().toLowerCase())),
    [options, query],
  )

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  return (
    <label className="searchable-select" ref={rootRef}>
      <span>{label}</span>
      <button
        aria-expanded={isOpen}
        className={[
          'searchable-select__trigger',
          isOpen ? 'searchable-select__trigger--open' : '',
          value ? 'searchable-select__trigger--filled' : '',
        ].filter(Boolean).join(' ')}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <Search aria-hidden="true" size={18} strokeWidth={2} />
        <em>{value || placeholder}</em>
        <ChevronDown aria-hidden="true" size={16} strokeWidth={2} />
      </button>

      {isOpen ? (
        <div className="searchable-select__menu">
          <div className="searchable-select__search">
            <Search aria-hidden="true" size={16} strokeWidth={2} />
            <input
              autoFocus
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Поиск..."
              type="text"
              value={query}
            />
          </div>
          <div className="searchable-select__options">
            {filteredOptions.map((option) => (
              <button
                className={option === value ? 'searchable-select__option searchable-select__option--active' : 'searchable-select__option'}
                key={option}
                onPointerDown={(event) => {
                  event.preventDefault()
                  onChange(option)
                  setQuery('')
                  setOpen(false)
                }}
                type="button"
              >
                {option}
              </button>
            ))}
            {filteredOptions.length === 0 ? <p>Ничего не найдено</p> : null}
          </div>
        </div>
      ) : null}
    </label>
  )
}
