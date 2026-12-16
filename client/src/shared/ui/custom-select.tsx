import { Fragment, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { FloatingMenu } from './floating-menu'
import { ChevronDown } from 'lucide-react'

export type CustomSelectOption<TValue extends string = string> = {
  label: string
  value: TValue
  group?: string
}

type CustomSelectProps<TValue extends string = string> = {
  ariaLabel?: string
  hideLabel?: boolean
  className?: string
  defaultValue?: TValue
  label: string
  name?: string
  onChange?: (value: TValue) => void
  options: Array<CustomSelectOption<TValue>>
  value?: TValue
}

export function CustomSelect<TValue extends string = string>({
  ariaLabel,
  hideLabel = false,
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
      <span className={hideLabel ? 'sr-only' : undefined}>{label}</span>
      {name ? <input name={name} type="hidden" value={selectedOption?.value ?? ''} /> : null}
      <button
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={isOpen ? 'custom-select__trigger custom-select__trigger--open' : 'custom-select__trigger'}
        onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false) } }}
        title={selectedOption?.label}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <em>{selectedOption?.label ?? ''}</em>
        <ChevronDown aria-hidden="true" size={16} strokeWidth={2} />
      </button>

      {isOpen ? (
        <FloatingMenu open={isOpen} anchorRef={rootRef} onClose={() => setOpen(false)} className="custom-select__menu" role="listbox" label={label}>
          {options.map((option, index) => (
            <Fragment key={option.value}>
              {option.group && option.group !== options[index - 1]?.group ? <div className="custom-select__group" role="presentation">{option.group}</div> : null}
            <button
              aria-selected={option.value === selectedValue}
              data-value={option.value}
              className={option.value === selectedValue ? 'custom-select__option custom-select__option--active' : 'custom-select__option'}
              onClick={() => selectOption(option.value)}
              onPointerDown={(event) => handleOptionPointerDown(event, option.value)}
              role="option"
              type="button"
            >
              {option.label}
            </button>
            </Fragment>
          ))}
        </FloatingMenu>
      ) : null}
    </div>
  )
}
