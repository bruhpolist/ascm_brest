import { useEffect, useState } from 'react'
import { ArrowLeft, Cpu, RefreshCw } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import type { DevicesResponse } from '../api/mqtt'
import { useMqttResource } from '../model/use-mqtt-resource'
import { MqttConnectionStatus } from './mqtt-connection-status'
import { MqttDevicesTab } from './mqtt-devices-tab'
import './mqtt-telemetry.css'

export function MqttDeviceDetailsPage() {
  // React Router уже декодирует параметр, включая уровни MQTT-топика.
  const { deviceTopic = '' } = useParams<{ deviceTopic: string }>()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [deviceTopic])
  const [refreshVersion, setRefreshVersion] = useState(0)
  const query = new URLSearchParams({ topic: deviceTopic })
  const { data, error, updatedAt } = useMqttResource<DevicesResponse>(`/mqtt/devices?${query}`, refreshVersion)
  const device = data?.devices.find((item) => item.topic === deviceTopic)

  return <section className="mqtt-page mqtt-device-details-page" aria-label="Детальная телеметрия устройства">
    <Link className="mqtt-back-link" to="/mqtt-telemetry"><ArrowLeft size={16} aria-hidden="true" />Все устройства MQTT</Link>
    <header className="mqtt-header">
      <div><div className="mqtt-eyebrow"><Cpu size={15} aria-hidden="true" /> УСТРОЙСТВО MQTT</div>
        <h1>{device?.name ?? (data && !error ? 'Устройство не найдено' : 'Телеметрия устройства')}</h1>
        <p>{device ? `Идентификатор: ${device.deviceId}` : 'Текущие показания и история изменений выбранного устройства'}</p>
      </div>
      <button className="mqtt-button" type="button" onClick={() => setRefreshVersion((value) => value + 1)}><RefreshCw size={16} aria-hidden="true" />Обновить</button>
    </header>
    <MqttConnectionStatus status={data?.status} error={error} updatedAt={updatedAt} />
    {device ? <MqttDevicesTab key={device.topic} devices={[device]} deviceTopic={device.topic} loading={false} refreshVersion={refreshVersion} />
      : <div className="mqtt-empty" role="status"><h2>{error ? 'Не удалось загрузить устройство' : !data ? 'Загружаем устройство…' : 'Данных этого устройства нет'}</h2>
        <p>{error ? 'Повторите обновление или вернитесь к списку устройств.' : !data ? 'Запрашиваем последние показания.' : 'Проверьте адрес или выберите устройство в общем списке MQTT.'}</p>
      </div>}
  </section>
}
