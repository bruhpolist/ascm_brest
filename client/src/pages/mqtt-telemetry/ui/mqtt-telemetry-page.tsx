import { useState } from 'react'
import { Radio, RefreshCw } from 'lucide-react'
import type { DevicesResponse } from '../api/mqtt'
import { MqttConnectionStatus } from './mqtt-connection-status'
import { useMqttResource } from '../model/use-mqtt-resource'
import { MqttDevicesTab } from './mqtt-devices-tab'
import { MqttMessagesTab } from './mqtt-messages-tab'
import { MqttSchemesTab } from './mqtt-schemes-tab'
import './mqtt-telemetry.css'

const tabs = [
  { id: 'devices', label: 'Устройства и графики' },
  { id: 'schemes', label: 'Схемы MQTT' },
  { id: 'messages', label: 'История сообщений' },
] as const

export function MqttTelemetryPage() {
  const [tab, setTab] = useState<typeof tabs[number]['id']>('devices')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const { data, error, updatedAt } = useMqttResource<DevicesResponse>('/mqtt/devices', refreshVersion)
  return (
    <section className="mqtt-page" aria-label="Телеметрия MQTT">
      <header className="mqtt-header">
        <div><div className="mqtt-eyebrow"><Radio size={15} aria-hidden="true" /> ВНЕШНИЙ БРОКЕР</div>
          <h1>Телеметрия MQTT</h1><p>Текущие показания устройств и история сообщений lora</p></div>
        <button className="mqtt-button" type="button" onClick={() => setRefreshVersion((value) => value + 1)}><RefreshCw size={16} aria-hidden="true" />Обновить</button>
      </header>
      <MqttConnectionStatus status={data?.status} error={error} updatedAt={updatedAt} />
      <div className="mqtt-tabs" role="tablist" aria-label="Разделы телеметрии" onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const index = tabs.findIndex((item) => item.id === tab)
        const next = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].id
        setTab(next)
        document.getElementById(`mqtt-${next}-tab`)?.focus()
      }}>
        {tabs.map((item) => <button key={item.id} id={`mqtt-${item.id}-tab`} role="tab" tabIndex={tab === item.id ? 0 : -1} aria-selected={tab === item.id} aria-controls={`mqtt-${item.id}-panel`} type="button" onClick={() => setTab(item.id)}>{item.label}</button>)}
      </div>
      <div id={`mqtt-${tab}-panel`} role="tabpanel" aria-labelledby={`mqtt-${tab}-tab`}>
        {tab === 'devices' && <MqttDevicesTab devices={data?.devices ?? []} loading={!data && !error} refreshVersion={refreshVersion} />}
        {tab === 'schemes' && <MqttSchemesTab devices={data?.devices ?? []} loading={!data && !error} />}
        {tab === 'messages' && <MqttMessagesTab devices={data?.devices ?? []} refreshVersion={refreshVersion} />}
      </div>
    </section>
  )
}
