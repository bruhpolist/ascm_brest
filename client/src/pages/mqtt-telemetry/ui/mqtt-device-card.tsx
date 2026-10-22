import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock3, Cpu } from 'lucide-react'
import type { DeviceField, DeviceState } from '../api/mqtt'
import { displayReceivedTime } from '../model/message-view'

const formatValue = (value: number | string) => typeof value === 'number'
  ? value.toLocaleString('ru-RU', { maximumFractionDigits: 3 }) : value

function FieldTime({ field }: { field: DeviceField }) {
  return <time dateTime={field.updatedAt} title={`Обновлено: ${displayReceivedTime(field.updatedAt)}`}>
    {displayReceivedTime(field.updatedAt)}
  </time>
}

export function MqttDeviceCard({ device, compact, showDetailsLink = true }: { device: DeviceState; compact: boolean; showDetailsLink?: boolean }) {
  const measurements = device.fields.filter((field) => field.chart)
  const statuses = device.fields.filter((field) => !field.chart)
  const critical = device.fields.some((field) => field.isCritical)
  return <article className={`mqtt-panel mqtt-device-card ${compact ? 'mqtt-device-card--compact' : 'mqtt-device-card--detailed'} ${critical ? 'mqtt-device-card--critical' : ''}`}>
    <header className="mqtt-device-card__header">
      <div className="mqtt-device-card__identity">
        <span className="mqtt-device-card__icon"><Cpu size={20} aria-hidden="true" /></span>
        <div><h3>{device.name}</h3><code>{device.deviceId}</code></div>
        <span className="mqtt-device-card__count">Показателей: {device.fields.length}</span>
      </div>
      <p className="mqtt-device-card__received"><Clock3 size={13} aria-hidden="true" />Последнее сообщение: <time dateTime={device.lastReceivedAt}>{displayReceivedTime(device.lastReceivedAt)}</time></p>
      {device.senderTime && <p className="mqtt-device-card__received">Время отправителя: {device.senderTime.replace('T', ' ')} (как передано)</p>}
    </header>
    <dl className={`mqtt-device-values ${measurements.length === 2 ? 'mqtt-device-values--pair' : ''}`}>
      {measurements.map((field) => <div key={field.key} className={field.isCritical ? 'mqtt-field--critical' : ''}>
        <dt>{field.label}</dt><dd>{formatValue(field.value)}{field.unit && <small>{field.unit}</small>}</dd>
        <FieldTime field={field} />
        {field.isCritical && <span className="mqtt-critical-label">Критический порог {field.limits?.criticalDirection === 'below' ? '≤' : '≥'} {field.limits?.critical}</span>}
      </div>)}
    </dl>
    {statuses.length > 0 && <dl className="mqtt-device-statuses">
      {statuses.map((field) => <div key={field.key} className={field.isCritical || (field.key === 'alarm' && field.value === 'Активен') ? 'mqtt-field--critical mqtt-device-status--alert' : ''}>
        <dt>{field.label}</dt><dd><span aria-hidden="true" />{formatValue(field.value)}</dd><FieldTime field={field} />
      </div>)}
    </dl>}
    {!device.fields.length && <p className="mqtt-device-card__empty">В сообщениях пока нет распознанных показателей.</p>}
    <footer><code title={device.topic}>{device.topic}</code>
      {device.retained && <span className="mqtt-badge mqtt-badge--retained">Сохранённое брокером</span>}
    </footer>
    {showDetailsLink && <div className="mqtt-device-card__actions"><Link className="mqtt-button mqtt-device-details-link" to={`/mqtt-telemetry/devices/${encodeURIComponent(device.topic)}`} aria-label={`Подробнее об устройстве ${device.name}, ${device.deviceId}`}>Подробнее об устройстве<ArrowUpRight size={16} aria-hidden="true" /></Link></div>}
  </article>
}
