import { useMemo, useState } from 'react'
import { type RiskEquipment, type RiskLevel } from '../../model/statistics-data'

type RiskTabId = 'all' | 'critical' | 'high'

const riskTabs: Array<{ id: RiskTabId; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'critical', label: 'Критичные' },
  { id: 'high', label: 'Высокий риск' },
]

const riskLevelClass: Record<RiskLevel, string> = {
  critical: 'critical',
  high: 'high',
  low: 'low',
  medium: 'medium',
}

function filterEquipment(activeTab: RiskTabId, equipment: RiskEquipment) {
  if (activeTab === 'critical') return equipment.level === 'critical'
  if (activeTab === 'high') return equipment.level === 'high'
  return true
}

type RiskEquipmentTableProps = {
  equipment?: RiskEquipment[]
}

export function RiskEquipmentTable({ equipment = [] }: RiskEquipmentTableProps) {
  const [activeTab, setActiveTab] = useState<RiskTabId>('all')
  const visibleEquipment = useMemo(
    () => equipment.filter((item) => filterEquipment(activeTab, item)),
    [activeTab, equipment],
  )

  return (
    <section className="risk-equipment-section">
      <header>
        <h2>Оборудование с повышенным риском</h2>
        <div className="risk-equipment-section__tabs" role="tablist" aria-label="Фильтр оборудования">
          {riskTabs.map((tab) => (
            <button
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? 'risk-equipment-section__tab risk-equipment-section__tab--active' : 'risk-equipment-section__tab'}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="risk-equipment-section__scroller">
        <table>
          <thead>
            <tr>
              <th>Оборудование</th>
              <th>Тип</th>
              <th>Локация</th>
              <th>Индекс риска</th>
              <th>Вероятность отказа</th>
              <th>Факторы риска</th>
              <th>Плановый ремонт</th>
            </tr>
          </thead>
          <tbody>
            {!visibleEquipment.length && <tr><td colSpan={7}>Нет оценок оборудования для выбранного фильтра.</td></tr>}
            {visibleEquipment.map((equipment) => (
              <tr key={equipment.id}>
                <td>
                  <span className="risk-equipment-name">
                    <span className={`risk-equipment-name__dot risk-equipment-name__dot--${riskLevelClass[equipment.level]}`} />
                    {equipment.name}
                  </span>
                </td>
                <td>{equipment.type}</td>
                <td>{equipment.location}</td>
                <td>
                  <span className="risk-progress">
                    <span className="risk-progress__track">
                      <span
                        className={`risk-progress__bar risk-progress__bar--${riskLevelClass[equipment.level]}`}
                        style={{ width: `${equipment.riskIndex}%` }}
                      />
                    </span>
                    <span className="risk-progress__value">{equipment.riskIndex}</span>
                  </span>
                </td>
                <td>{equipment.failureProbability}</td>
                <td>
                  <div className="risk-factor-tags">
                    {equipment.factors.map((factor) => (
                      <span key={factor}>{factor}</span>
                    ))}
                  </div>
                </td>
                <td>{equipment.plannedRepair}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
