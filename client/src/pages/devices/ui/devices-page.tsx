import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AddDeviceModal } from '../../../features/devices/add-device/ui/add-device-modal'
import { managedDevices, type ManagedDevice } from '../../../widgets/devices-management/model/devices'
import { DevicesTable } from '../../../widgets/devices-management/ui/devices-table'
import {
  DevicesToolbar,
  type DeviceProtocolFilter,
  type DeviceStatusFilter,
} from '../../../widgets/devices-management/ui/devices-toolbar'
import { SubstationsManagement } from '../../../widgets/devices-management/ui/substations-management'

type DevicesPageTab = 'devices' | 'substations'

const pageTabs: Array<{ id: DevicesPageTab; label: string }> = [
  { id: 'devices', label: 'Управление устройствами' },
  { id: 'substations', label: 'Управление подстанциями' },
]

export function DevicesPage() {
  const [devices, setDevices] = useState<ManagedDevice[]>(managedDevices)
  const [searchParams, setSearchParams] = useSearchParams()
  const activePageTab: DevicesPageTab = searchParams.get('tab') === 'substations' ? 'substations' : 'devices'
  function setActivePageTab(tab: DevicesPageTab) { setSearchParams(current => { const next = new URLSearchParams(current); next.set('tab', tab); return next }) }
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<DeviceStatusFilter>('all')
  const [protocolFilter, setProtocolFilter] = useState<DeviceProtocolFilter>('all')
  const [isAddModalOpen, setAddModalOpen] = useState(false)

  const filteredDevices = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return devices.filter((device) => {
      const matchesSearch = !normalizedSearch
        || device.substationName.toLowerCase().includes(normalizedSearch)
        || device.physicalAddress.toLowerCase().includes(normalizedSearch)
        || device.ipAddress.includes(normalizedSearch)

      const matchesStatus = statusFilter === 'all' || device.availability === statusFilter
      const matchesProtocol = protocolFilter === 'all' || device.protocol === protocolFilter

      return matchesSearch && matchesStatus && matchesProtocol
    })
  }, [devices, protocolFilter, search, statusFilter])

  function addDevice(device: ManagedDevice) {
    setDevices((currentDevices) => [device, ...currentDevices])
  }

  return (
    <section className="min-h-full bg-white p-[64px] max-[900px]:p-[24px]">
      <div className="flex w-full flex-col gap-[32px]">
        <header className="flex h-[68px] flex-col gap-[8px]">
          <h1 className="text-[24px] font-normal leading-[36px] text-[#03121e]">
            {activePageTab === 'devices' ? 'Управление устройствами' : 'Управление подстанциями'}
          </h1>
          <p className="text-[16px] font-normal leading-[24px] text-[#717182]">
            Мониторинг и управление устройствами подстанций в режиме реального времени
          </p>
        </header>

        <div className="flex w-fit items-center gap-[20px] border-b border-[#d1d5db]">
          {pageTabs.map((tab) => (
            <button
              className={`-mb-px h-[36px] border-b-2 px-[1px] text-[14px] font-medium leading-[20px] transition ${
                activePageTab === tab.id
                  ? 'border-[#222020] text-[#222020]'
                  : 'border-transparent text-[#717182] hover:text-[#222020]'
              }`}
              key={tab.id}
              onClick={() => setActivePageTab(tab.id)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex w-full flex-col gap-[16px]">
          {activePageTab === 'devices' ? (
            <>
              <DevicesToolbar
                protocolFilter={protocolFilter}
                search={search}
                statusFilter={statusFilter}
                onAddDevice={() => setAddModalOpen(true)}
                onProtocolFilterChange={setProtocolFilter}
                onSearchChange={setSearch}
                onStatusFilterChange={setStatusFilter}
              />
              <DevicesTable devices={filteredDevices} />
              <p className="text-[14px] font-normal leading-[20px] text-[#717182]">
                Показано {filteredDevices.length} из {devices.length} устройств
              </p>
            </>
          ) : (
            <SubstationsManagement />
          )}
        </div>
      </div>

      <AddDeviceModal
        isOpen={isAddModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSubmit={addDevice}
      />
    </section>
  )
}
