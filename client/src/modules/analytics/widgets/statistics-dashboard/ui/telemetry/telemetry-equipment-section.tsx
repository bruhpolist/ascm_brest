import { getEquipmentCards, type ReportTelemetry } from '../../model/report-analytics'
import { TelemetryEquipmentCard } from './telemetry-equipment-card'

export function TelemetryEquipmentSection({ telemetry, type }: { telemetry?: ReportTelemetry; type?: 'transformer' | 'rectifier' | 'other' }) {
  const cards = getEquipmentCards(telemetry)
  const groups = [{ type: 'transformer', title: 'Трансформаторы' }, { type: 'rectifier', title: 'Выпрямители' }, { type: 'other', title: 'Прочее оборудование' }]
  return <section className="telemetry-equipment-section"><div className="telemetry-equipment-section__grid">
    {groups.filter(group => !type || type === group.type).map(group => <div className="telemetry-equipment-section__column" key={group.type}>
      <h2>{group.title}</h2>
      {!cards.some(card => card.type === group.type) && <p>Нет оборудования этого типа в загруженном отчёте.</p>}
      {cards.filter(card => card.type === group.type).map(card => <TelemetryEquipmentCard equipment={card} key={card.id} />)}
    </div>)}
  </div></section>
}
