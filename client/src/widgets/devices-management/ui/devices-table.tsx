import type { ManagedDevice } from '../model/devices'
import { DeviceStatusBadge } from './device-status-badge'
import chevronUpIcon from '../../../assets/figma/devices/chevron-up.svg'

type DevicesTableProps = {
  devices: ManagedDevice[]
}

const columnClass = 'flex min-w-0 flex-1 items-center justify-center px-[8px] py-[10px]'

export function DevicesTable({ devices }: DevicesTableProps) {
  return (
    <div className="w-full overflow-x-auto rounded-[10px] border border-[rgba(0,0,0,0.1)] bg-white px-px pb-[8px]">
      <div className="min-w-[1040px]">
        <div className="bg-[#f1f5f9]">
          <div className="flex w-full items-center border-b border-[rgba(0,0,0,0.1)]">
            <div className={`${columnClass} justify-start gap-[7px]`}>
              <span className="text-[14px] font-normal leading-[19px] text-[#001221]">Название подстанции</span>
              <img alt="" className="h-[16px] w-[16px] shrink-0" src={chevronUpIcon} />
            </div>
            <div className={`${columnClass} justify-start`}>
              <span className="text-[14px] font-normal leading-[19px] text-[#001221]">Физический адрес</span>
            </div>
            <div className={columnClass}>
              <span className="text-[14px] font-normal leading-[19px] text-[#001221]">IP-адрес</span>
            </div>
            <div className={columnClass}>
              <span className="text-[14px] font-normal leading-[19px] text-[#001221]">Порт</span>
            </div>
            <div className={columnClass}>
              <span className="text-[14px] font-normal leading-[19px] text-[#001221]">Протокол</span>
            </div>
            <div className={columnClass}>
              <span className="text-center text-[14px] font-normal leading-[19px] text-[#001221]">Статус доступности</span>
            </div>
            <div className={columnClass}>
              <span className="text-[14px] font-normal leading-[19px] text-[#001221]">Последняя активность</span>
            </div>
          </div>
        </div>

        <div>
          {devices.map((device, index) => (
            <div
              className={`flex w-full items-center ${index === devices.length - 1 ? '' : 'border-b border-[rgba(0,0,0,0.1)]'}`}
              key={device.id}
            >
              <div className={`${columnClass} justify-start py-[9px]`}>
                <span className="min-w-0 flex-1 text-[14px] font-normal leading-[19px] text-[#001221]">{device.substationName}</span>
              </div>
              <div className={`${columnClass} justify-start py-[9px]`}>
                <span className="min-w-0 flex-1 text-[14px] font-normal leading-[19px] text-[#001221]">{device.physicalAddress}</span>
              </div>
              <div className={`${columnClass} py-[9px]`}>
                <span className="font-mono text-[14px] leading-[18px] text-[#001221]">{device.ipAddress}</span>
              </div>
              <div className={`${columnClass} py-[9px]`}>
                <span className="text-[14px] font-normal leading-[19px] text-[#001221]">{device.port}</span>
              </div>
              <div className={`${columnClass} py-[9px]`}>
                <span className="text-[14px] font-normal leading-[19px] text-[#001221]">{device.protocol}</span>
              </div>
              <div className={`${columnClass} py-[8px]`}>
                <DeviceStatusBadge availability={device.availability} />
              </div>
              <div className={`${columnClass} py-[9px]`}>
                <span className="text-[14px] font-normal leading-[19px] text-[#697988]">{device.lastActivity}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
