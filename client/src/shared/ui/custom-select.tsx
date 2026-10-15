import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ChevronDown } from 'lucide-react'

export type CustomSelectOption<TValue extends string = string> = {
  label: string
  value: TValue
}

type CustomSelectProps<TValue extends string = string> = {
  className?: string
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
    if (value !== undefined) {
      setInternalValue(value)
    }
  }, [value])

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
      <span>{label}</span>
      {name ? <input name={name} type="hidden" value={selectedOption?.value ?? ''} /> : null}
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={isOpen ? 'custom-select__trigger custom-select__trigger--open' : 'custom-select__trigger'}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <em>{selectedOption?.label ?? ''}</em>
        <ChevronDown aria-hidden="true" size={16} strokeWidth={2} />
      </button>

      {isOpen ? (
        <div className="custom-select__menu" role="listbox">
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
