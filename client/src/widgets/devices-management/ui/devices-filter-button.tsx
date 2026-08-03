import { useEffect, useRef, useState } from 'react'
import filterIcon from '../../../assets/figma/devices/filter.svg'
import chevronDownIcon from '../../../assets/figma/devices/chevron-down.svg'

type DevicesFilterButtonProps<TValue extends string> = {
  label: string
  options: Array<{ label: string; value: TValue }>
  value: TValue
  onChange: (value: TValue) => void
}

export function DevicesFilterButton<TValue extends string>({
  label,
  onChange,
  options,
  value,
}: DevicesFilterButtonProps<TValue>) {
  const [isOpen, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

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

  function selectOption(nextValue: TValue) {
    onChange(nextValue)
    setOpen(false)
  }

  return (
    <div className="relative h-[40px] w-max shrink-0" ref={rootRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="inline-flex h-[40px] w-max items-center gap-[12px] rounded-[12px] border-0 bg-[#f5f5f5] px-[18px] py-[8px] text-[14px] font-medium leading-[20px] text-[#0f0f10] transition hover:bg-[#eeeeee]"
        type="button"
        onClick={() => setOpen((currentValue) => !currentValue)}
      >
        <img alt="" className="h-[16px] w-[16px] shrink-0" src={filterIcon} />
        <span className="shrink-0 whitespace-nowrap">{label}</span>
        <img
          alt=""
          className={`h-[5.5px] w-[9.5px] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          src={chevronDownIcon}
        />
      </button>

      {isOpen ? (
        <div
          className="absolute right-0 top-[46px] z-30 min-w-full overflow-hidden rounded-[12px] border border-[#e5e7eb] bg-white p-[4px] shadow-[0_12px_32px_rgba(15,23,42,0.14)]"
          role="listbox"
        >
          {options.map((option) => (
            <button
              aria-selected={option.value === value}
              className={[
                'flex h-[34px] w-full items-center rounded-[8px] px-[10px] text-left text-[14px] font-medium leading-[20px] transition',
                option.value === value
                  ? 'bg-[#f0f2f5] text-[#0f0f10]'
                  : 'text-[#364153] hover:bg-[#f7f8fa] hover:text-[#0f0f10]',
              ].join(' ')}
              key={option.value}
              role="option"
              type="button"
              onClick={() => selectOption(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
