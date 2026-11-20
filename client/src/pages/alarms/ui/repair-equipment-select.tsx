import { useEffect, useState } from 'react'
import { apiFetch } from '../../../shared/api/http'

type Device = { id: string; name: string; substationCode: string | null; substationName: string | null }
export function RepairEquipmentSelect({ substation, deviceId, onChange }: {
  substation: string; deviceId: string
  onChange: (selection: { substation: string; equipment: string; deviceId: string }) => void
}) {
  const [devices, setDevices] = useState<Device[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    apiFetch<Device[]>('/devices').then((items) => { if (active) setDevices(items) })
      .catch(() => { if (active) setError('Не удалось загрузить устройства. Откройте форму повторно.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const stations = Array.from(new Map(devices.filter((device) => device.substationCode).map((device) => [device.substationCode!, device.substationName])).entries())
  return <div className="ac-fields">
    <label>1. Тяговая подстанция
      <select aria-label="1. Тяговая подстанция" required disabled={loading || Boolean(error)} value={substation} onChange={(event) => onChange({ substation: event.target.value, equipment: '', deviceId: '' })}>
        <option value="">{loading ? 'Загрузка…' : 'Выберите подстанцию'}</option>
        {stations.map(([code, name]) => <option key={code} value={code}>{code}{name ? ` · ${name}` : ''}</option>)}
      </select>
    </label>
    <label>2. Устройство
      <select aria-label="2. Устройство" required disabled={!substation || loading} value={deviceId} onChange={(event) => {
        const device = devices.find((item) => item.id === event.target.value)
        onChange({ substation, deviceId: device?.id ?? '', equipment: device?.name ?? '' })
      }}>
        <option value="">{substation ? 'Выберите устройство' : 'Сначала выберите подстанцию'}</option>
        {devices.filter((device) => device.substationCode === substation).map((device) => <option key={device.id} value={device.id}>{device.name}</option>)}
      </select>
    </label>
    {error ? <p role="alert">{error}</p> : null}
  </div>
}
