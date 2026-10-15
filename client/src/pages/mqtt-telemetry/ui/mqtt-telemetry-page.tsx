import { useState } from 'react'
import { Radio, RefreshCw } from 'lucide-react'
import type { DevicesResponse } from '../api/mqtt'
import { MqttConnectionStatus } from './mqtt-connection-status'
import { useMqttResource } from '../model/use-mqtt-resource'
import { MqttDevicesTab } from './mqtt-devices-tab'
import { MqttMessagesTab } from './mqtt-messages-tab'
import './mqtt-telemetry.css'

export function MqttTelemetryPage() {
  const [tab, setTab] = useState<'devices' | 'messages'>('devices')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const { data, error, updatedAt } = useMqttResource<DevicesResponse>('/mqtt/devices', refreshVersion)
  return (
    <section className="mqtt-page" aria-label="Телеметрия MQTT">
      <header className="mqtt-header">
        <div><div className="mqtt-eyebrow"><Radio size={15} aria-hidden="true" /> ВНЕШНИЙ БРОКЕР</div>
          <h1>Телеметрия MQTT</h1><p>Текущие показания устройств и история сообщений decoded</p></div>
        <button className="mqtt-button" type="button" onClick={() => setRefreshVersion((value) => value + 1)}><RefreshCw size={16} aria-hidden="true" />Обновить</button>
      </header>
      <MqttConnectionStatus status={data?.status} error={error} updatedAt={updatedAt} />
      <div className="mqtt-tabs" role="tablist" aria-label="Разделы телеметрии" onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const next = event.key === 'Home' ? 'devices' : event.key === 'End' ? 'messages' : tab === 'devices' ? 'messages' : 'devices'
        setTab(next)
        document.getElementById(`mqtt-${next}-tab`)?.focus()
      }}>
        <button id="mqtt-devices-tab" role="tab" tabIndex={tab === 'devices' ? 0 : -1} aria-selected={tab === 'devices'} aria-controls="mqtt-devices-panel" type="button" onClick={() => setTab('devices')}>Устройства и графики</button>
        <button id="mqtt-messages-tab" role="tab" tabIndex={tab === 'messages' ? 0 : -1} aria-selected={tab === 'messages'} aria-controls="mqtt-messages-panel" type="button" onClick={() => setTab('messages')}>История сообщений</button>
      </div>
      {tab === 'devices' ? <div id="mqtt-devices-panel" role="tabpanel" aria-labelledby="mqtt-devices-tab"><MqttDevicesTab devices={data?.devices ?? []} loading={!data && !error} refreshVersion={refreshVersion} /></div>
        : <div id="mqtt-messages-panel" role="tabpanel" aria-labelledby="mqtt-messages-tab"><MqttMessagesTab devices={data?.devices ?? []} refreshVersion={refreshVersion} /></div>}
    </section>
  )
}
