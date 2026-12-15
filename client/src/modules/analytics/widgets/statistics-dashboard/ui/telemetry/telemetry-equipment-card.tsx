import { DeviceAnalysis } from './device-analysis'
import type { TelemetryEquipmentCard as TelemetryEquipmentCardType } from '../../model/statistics-data'

type TelemetryEquipmentCardProps = {
  equipment: TelemetryEquipmentCardType
}

export function TelemetryEquipmentCard({ equipment }: TelemetryEquipmentCardProps) {
  return (
    <article className={`telemetry-equipment-card telemetry-equipment-card--${equipment.status}`}>
      <header>
        <div className="telemetry-equipment-card__title">
          <span className={`telemetry-status-dot telemetry-status-dot--${equipment.status}`} />
          <h3>{equipment.name}</h3>
        </div>
        <span className={`telemetry-status-badge telemetry-status-badge--${equipment.status}`}>
          {equipment.location}
        </span>
      </header>

      <div className="telemetry-equipment-card__params">
        {equipment.parameters.map((parameter) => (
          <div className={`telemetry-equipment-card__param telemetry-equipment-card__param--${parameter.tone ?? 'default'}`} key={parameter.label}>
            <span>{parameter.label}</span>
            <strong>{parameter.value}</strong>
          </div>
        ))}
      </div>
      <DeviceAnalysis assessment={equipment.assessment} />
    </article>
  )
}
