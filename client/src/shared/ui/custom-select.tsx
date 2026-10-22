import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ChevronDown } from 'lucide-react'

export type CustomSelectOption<TValue extends string = string> = {
  label: string
  value: TValue
}

type CustomSelectProps<TValue extends string = string> = {
  className?: string
  disabled?: boolean
  defaultValue?: TValue
  label: string
  name?: string
  onChange?: (value: TValue) => void
  options: Array<CustomSelectOption<TValue>>
  value?: TValue
}

export function CustomSelect<TValue extends string = string>({
  className = '',
  defaultValue,
  disabled = false,
  label,
  name,
  onChange,
  options,
  value,
}: CustomSelectProps<TValue>) {
  const [isOpen, setOpen] = useState(false)
  const [internalValue, setInternalValue] = useState<TValue>(value ?? defaultValue ?? options[0]?.value)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const selectedValue = value ?? internalValue
  const selectedOption = options.find((option) => option.value === selectedValue) ?? options[0]

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    const handlePointerDown = (event: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  function selectOption(nextValue: TValue) {
    setInternalValue(nextValue)
    onChange?.(nextValue)
    setOpen(false)
  }

  function handleOptionPointerDown(event: ReactPointerEvent<HTMLButtonElement>, nextValue: TValue) {
    event.preventDefault()
    event.stopPropagation()
    selectOption(nextValue)
  }

  return (
    <div className={`custom-select ${className}`.trim()} ref={rootRef}>
      {label && <span>{label}</span>}
      {name ? <input name={name} type="hidden" value={selectedOption?.value ?? ''} /> : null}
      <button
        aria-label={label || undefined}
        disabled={disabled}
        aria-expanded={isOpen && !disabled}
        aria-haspopup="listbox"
        className={isOpen ? 'custom-select__trigger custom-select__trigger--open' : 'custom-select__trigger'}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={event => {
          if (event.key === 'Escape') setOpen(false)
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            const index = options.findIndex(option => option.value === selectedValue)
            const next = options[(index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length]
            if (next) selectOption(next.value)
          }
        }}
        type="button"
      >
        <em>{selectedOption?.label ?? ''}</em>
        <ChevronDown aria-hidden="true" size={16} strokeWidth={2} />
      </button>

      {isOpen && !disabled ? (
        <div className="custom-select__menu" role="listbox" aria-label={label || undefined} onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); rootRef.current?.querySelector('button')?.focus() } }}>
          {options.map((option) => (
            <button
              aria-selected={option.value === selectedValue}
              className={option.value === selectedValue ? 'custom-select__option custom-select__option--active' : 'custom-select__option'}
              key={option.value}
              onClick={() => selectOption(option.value)}
              onPointerDown={(event) => handleOptionPointerDown(event, option.value)}
              role="option"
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
