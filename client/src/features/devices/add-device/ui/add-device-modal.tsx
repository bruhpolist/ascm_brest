import { useEffect, useState, type FormEvent } from 'react'
import { Modal } from '../../../../shared/ui/modal'
import { CustomSelect, type CustomSelectOption } from '../../../../shared/ui/custom-select'
import {
  deviceProtocolOptions,
  type ManagedDevice,
} from '../../../../widgets/devices-management/model/devices'

type AddDeviceModalProps = {
  isOpen: boolean
  onClose: () => void
  onSubmit: (device: ManagedDevice) => void
}

type AddDeviceForm = Omit<ManagedDevice, 'id'>

const emptyForm: AddDeviceForm = {
  availability: 'online',
  ipAddress: '',
  lastActivity: '',
  physicalAddress: '',
  port: '',
  protocol: 'Modbus RTU',
  substationName: '',
}

function getCurrentActivityDate() {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')

  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function createDeviceId(substationName: string) {
  const normalized = substationName
    .trim()
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '-')
    .replace(/^-|-$/g, '')

  return `${normalized || 'device'}-${Date.now()}`
}

function TextField({
  label,
  onChange,
  placeholder,
  value,
}: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="flex flex-col gap-[8px] text-[14px] font-medium leading-[20px] text-[#1f2937]">
      {label}
      <input
        className="h-[40px] rounded-[10px] border border-[#d9dde3] bg-white px-[12px] text-[14px] font-normal leading-[20px] text-[#001221] outline-none transition placeholder:text-[#9ca3af] focus:border-[#222020]"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

const availabilityOptions: Array<CustomSelectOption<AddDeviceForm['availability']>> = [
  { label: 'Онлайн', value: 'online' },
  { label: 'Офлайн', value: 'offline' },
]

export function AddDeviceModal({ isOpen, onClose, onSubmit }: AddDeviceModalProps) {
  const [form, setForm] = useState<AddDeviceForm>(() => ({
    ...emptyForm,
    lastActivity: getCurrentActivityDate(),
  }))

  useEffect(() => {
    if (isOpen) {
      setForm({
        ...emptyForm,
        lastActivity: getCurrentActivityDate(),
      })
    }
  }, [isOpen])

  function updateField<TField extends keyof AddDeviceForm>(field: TField, value: AddDeviceForm[TField]) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    onSubmit({
      ...form,
      id: createDeviceId(form.substationName),
      ipAddress: form.ipAddress.trim(),
      lastActivity: form.lastActivity.trim(),
      physicalAddress: form.physicalAddress.trim(),
      port: form.port.trim(),
      substationName: form.substationName.trim(),
    })
    onClose()
  }

  const isSubmitDisabled = !form.substationName.trim()
    || !form.physicalAddress.trim()
    || !form.ipAddress.trim()
    || !form.port.trim()
    || !form.lastActivity.trim()

  return (
    <Modal className="w-[560px] max-w-[calc(100vw-32px)] overflow-x-hidden overflow-y-auto" isOpen={isOpen} title="Добавить устройство" onClose={onClose}>
      <form className="flex flex-col gap-[20px] p-[24px]" onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-[16px] max-[640px]:grid-cols-1">
          <TextField
            label="Название объекта"
            placeholder="ТП №1 · МВ 1"
            value={form.substationName}
            onChange={(value) => updateField('substationName', value)}
          />
          <TextField
            label="Физический адрес"
            placeholder="ул. Центральная, 10"
            value={form.physicalAddress}
            onChange={(value) => updateField('physicalAddress', value)}
          />
          <TextField
            label="IP-адрес"
            placeholder="10.10.5.01"
            value={form.ipAddress}
            onChange={(value) => updateField('ipAddress', value)}
          />
          <TextField
            label="Порт"
            placeholder="502"
            value={form.port}
            onChange={(value) => updateField('port', value)}
          />
          <CustomSelect
            label="Протокол"
            onChange={(value) => updateField('protocol', value)}
            options={deviceProtocolOptions}
            value={form.protocol}
          />
          <CustomSelect
            label="Статус доступности"
            onChange={(value) => updateField('availability', value)}
            options={availabilityOptions}
            value={form.availability}
          />
          <div className="col-span-2 max-[640px]:col-span-1">
            <TextField
              label="Последняя активность"
              placeholder="27.02.2026 10:24"
              value={form.lastActivity}
              onChange={(value) => updateField('lastActivity', value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-[8px] border-t border-[#e5e7eb] pt-[20px]">
          <button
            className="inline-flex h-[40px] items-center justify-center rounded-[10px] border border-[#d1d5db] bg-white px-[16px] text-[14px] font-medium leading-[20px] text-[#374151] transition hover:bg-[#f9fafb]"
            type="button"
            onClick={onClose}
          >
            Отмена
          </button>
          <button
            className="inline-flex h-[40px] items-center justify-center rounded-[10px] border border-[#222020] bg-[#222020] px-[16px] text-[14px] font-medium leading-[20px] text-white transition hover:bg-[#111111] disabled:cursor-not-allowed disabled:border-[#d1d5db] disabled:bg-[#e5e7eb] disabled:text-[#9ca3af]"
            disabled={isSubmitDisabled}
            type="submit"
          >
            Добавить устройство
          </button>
        </div>
      </form>
    </Modal>
  )
}
