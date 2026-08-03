import type { DeviceAvailability } from '../model/devices'
import onlineIcon from '../../../assets/figma/devices/status-online.svg'
import offlineIcon from '../../../assets/figma/devices/status-offline.svg'

type DeviceStatusBadgeProps = {
  availability: DeviceAvailability
}

const statusConfig = {
  online: {
    icon: onlineIcon,
    label: 'Онлайн',
    className: 'bg-[#bdf0b4] text-[#016630]',
  },
  offline: {
    icon: offlineIcon,
    label: 'Офлайн',
    className: 'border border-transparent bg-[#e2e2e5] text-[#364153]',
  },
} satisfies Record<DeviceAvailability, { icon: string; label: string; className: string }>

export function DeviceStatusBadge({ availability }: DeviceStatusBadgeProps) {
  const status = statusConfig[availability]

  return (
    <span className={`inline-flex h-[25px] items-center gap-[6px] rounded-[8px] px-[8px] py-[4px] text-[12px] leading-[17px] ${status.className}`}>
      <img alt="" className="h-[12px] w-[12px] shrink-0" src={status.icon} />
      {status.label}
    </span>
  )
}
