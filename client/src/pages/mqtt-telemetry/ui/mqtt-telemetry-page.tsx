import { useState } from 'react'
import { Radio, RefreshCw } from 'lucide-react'
import type { DevicesResponse } from '../api/mqtt'
import { MqttConnectionStatus } from './mqtt-connection-status'
import { useMqttResource } from '../model/use-mqtt-resource'
import { MqttDevicesTab } from './mqtt-devices-tab'
import { MqttMessagesTab } from './mqtt-messages-tab'
import { MqttSchemesTab } from './mqtt-schemes-tab'
import './mqtt-telemetry.css'

export function MqttTelemetryPage({ tab = 'devices' }: { tab?: 'devices' | 'schemes' | 'messages' }) {
  const [refreshVersion, setRefreshVersion] = useState(0)
  const { data, error, updatedAt } = useMqttResource<DevicesResponse>('/mqtt/devices', refreshVersion)
  return (
    <section className="mqtt-page" aria-label="Телеметрия MQTT">
      <header className="mqtt-header">
        <div><div className="mqtt-eyebrow"><Radio size={15} aria-hidden="true" /> ВНЕШНИЙ БРОКЕР</div>
          <h1>{tab === 'devices' ? 'Устройства и графики' : tab === 'schemes' ? 'Схемы MQTT' : 'История сообщений MQTT'}</h1><p>Текущие показания устройств и история сообщений lora</p></div>
        <button className="mqtt-button" type="button" onClick={() => setRefreshVersion((value) => value + 1)}><RefreshCw size={16} aria-hidden="true" />Обновить</button>
      </header>
      <MqttConnectionStatus status={data?.status} error={error} updatedAt={updatedAt} />
      {data?.devices.some((device) => device.fields.some((field) => field.isCritical)) && <div className="mqtt-alert" role="alert">
        Достигнуты критические пороги: {data.devices.flatMap((device) => device.fields.filter((field) => field.isCritical).map((field) => `${device.deviceId}: ${field.label}`)).join('; ')}.
        Показаны последние известные значения; время получения указано у каждого поля.
      </div>}
      <div>
        {tab === 'devices' && <MqttDevicesTab devices={data?.devices ?? []} loading={!data && !error} refreshVersion={refreshVersion} />}
        {tab === 'schemes' && <MqttSchemesTab devices={data?.devices ?? []} loading={!data && !error} />}
        {tab === 'messages' && <MqttMessagesTab devices={data?.devices ?? []} refreshVersion={refreshVersion} />}
      </div>
    </section>
  )
}
