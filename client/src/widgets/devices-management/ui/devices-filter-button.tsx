import { useRef, useState } from 'react'
import { FloatingMenu } from '../../../shared/ui/floating-menu'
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

  function selectOption(nextValue: TValue) {
    onChange(nextValue)
    setOpen(false)
  }

  return (
    <div className="relative h-[40px] w-[220px] min-w-0 max-w-full" ref={rootRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="inline-flex h-[40px] w-full min-w-0 items-center gap-[12px] rounded-[12px] border-0 bg-[#f5f5f5] px-[18px] py-[8px] text-[14px] font-medium leading-[20px] text-[#0f0f10] transition hover:bg-[#eeeeee]"
        type="button"
        onClick={() => setOpen((currentValue) => !currentValue)}
      >
        <img alt="" className="h-[16px] w-[16px] shrink-0" src={filterIcon} />
        <span className="min-w-0 flex-1 truncate" title={label}>{label}</span>
        <img
          alt=""
          className={`h-[5.5px] w-[9.5px] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          src={chevronDownIcon}
        />
      </button>

      {isOpen ? (
        <FloatingMenu open={isOpen} anchorRef={rootRef} onClose={() => setOpen(false)} className="rounded-[12px] border border-[#e5e7eb] bg-white p-[4px] shadow-lg" role="listbox" label="Выбор фильтра">
          {options.map((option) => (
            <button
              aria-selected={option.value === value}
              className={[
                'flex min-h-[34px] shrink-0 w-full whitespace-normal break-words py-[8px] items-center rounded-[8px] px-[10px] text-left text-[14px] font-medium leading-[20px] transition',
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
        </FloatingMenu>
      ) : null}
    </div>
  )
}
