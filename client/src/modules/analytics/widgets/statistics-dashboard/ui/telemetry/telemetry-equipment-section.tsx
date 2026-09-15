import { telemetryEquipmentCards } from '../../model/statistics-data'
import { TelemetryEquipmentCard } from './telemetry-equipment-card'

export function TelemetryEquipmentSection() {
  const transformers = telemetryEquipmentCards.filter((equipment) => equipment.type === 'transformer')
  const rectifiers = telemetryEquipmentCards.filter((equipment) => equipment.type === 'rectifier')

  return (
    <section className="telemetry-equipment-section">
      <div className="telemetry-equipment-section__grid">
        <div className="telemetry-equipment-section__column">
          <h2>Трансформаторы</h2>
          {transformers.map((equipment) => (
            <TelemetryEquipmentCard equipment={equipment} key={equipment.id} />
          ))}
        </div>

        <div className="telemetry-equipment-section__column">
          <h2>Выпрямители</h2>
          {rectifiers.map((equipment) => (
            <TelemetryEquipmentCard equipment={equipment} key={equipment.id} />
          ))}
        </div>
      </div>
    </section>
  )
}
