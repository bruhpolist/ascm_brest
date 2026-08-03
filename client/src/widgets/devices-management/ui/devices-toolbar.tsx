import type { DeviceAvailability, ManagedDevice } from '../model/devices'
import { DevicesFilterButton } from './devices-filter-button'
import searchIcon from '../../../assets/figma/devices/search.svg'
import plusHorizontalIcon from '../../../assets/figma/devices/plus-horizontal.svg'
import plusVerticalIcon from '../../../assets/figma/devices/plus-vertical.svg'

export type DeviceStatusFilter = 'all' | DeviceAvailability
export type DeviceProtocolFilter = 'all' | ManagedDevice['protocol']

type DevicesToolbarProps = {
  protocolFilter: DeviceProtocolFilter
  search: string
  statusFilter: DeviceStatusFilter
  onAddDevice: () => void
  onProtocolFilterChange: (value: DeviceProtocolFilter) => void
  onSearchChange: (value: string) => void
  onStatusFilterChange: (value: DeviceStatusFilter) => void
}

const statusOptions: Array<{ label: string; value: DeviceStatusFilter }> = [
  { label: 'Все статусы', value: 'all' },
  { label: 'Онлайн', value: 'online' },
  { label: 'Офлайн', value: 'offline' },
]

const protocolOptions: Array<{ label: string; value: DeviceProtocolFilter }> = [
  { label: 'Все протоколы', value: 'all' },
  { label: 'Modbus TCP', value: 'Modbus TCP' },
  { label: 'МЭК-104', value: 'МЭК-104' },
]

function PlusIcon() {
  return (
    <span className="relative h-[16px] w-[16px] shrink-0 overflow-hidden">
      <img alt="" className="absolute left-[3.3px] top-[7.25px] h-[1.5px] w-[9.4px]" src={plusHorizontalIcon} />
      <img alt="" className="absolute left-[7.25px] top-[3.3px] h-[9.4px] w-[1.5px]" src={plusVerticalIcon} />
    </span>
  )
}

export function DevicesToolbar({
  onAddDevice,
  onProtocolFilterChange,
  onSearchChange,
  onStatusFilterChange,
  protocolFilter,
  search,
  statusFilter,
}: DevicesToolbarProps) {
  const statusLabel = statusOptions.find((option) => option.value === statusFilter)?.label ?? 'Все статусы'
  const protocolLabel = protocolOptions.find((option) => option.value === protocolFilter)?.label ?? 'Все протоколы'

  return (
    <div className="flex w-full items-center justify-between gap-[16px] max-[900px]:flex-col max-[900px]:items-stretch">
      <label className="flex h-[36px] w-[260px] shrink-0 items-center gap-[4px] rounded-[12px] border border-[rgba(0,0,0,0.08)] bg-[#f0f2f5] px-[13px] py-[9px] max-[900px]:w-full">
        <img alt="" className="h-[13px] w-[13px] shrink-0" src={searchIcon} />
        <input
          aria-label="Поиск по подстанциям"
          className="min-w-0 flex-1 bg-transparent text-[12px] leading-[15px] text-[#001221] outline-none placeholder:text-[#6e7681]"
          placeholder="Поиск по подстанциям..."
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </label>

      <div className="flex shrink-0 items-start gap-[16px] max-[900px]:flex-wrap">
        <DevicesFilterButton
          label={statusLabel}
          options={statusOptions}
          value={statusFilter}
          onChange={onStatusFilterChange}
        />
        <DevicesFilterButton
          label={protocolLabel}
          options={protocolOptions}
          value={protocolFilter}
          onChange={onProtocolFilterChange}
        />
        <button
          className="inline-flex h-[40px] shrink-0 items-center justify-center gap-[8px] rounded-[12px] border-0 bg-[#222020] px-[16px] py-[8px] text-[14px] font-medium leading-[20px] text-white transition hover:bg-[#111111]"
          type="button"
          onClick={onAddDevice}
        >
          <PlusIcon />
          Добавить устройство
        </button>
      </div>
    </div>
  )
}
