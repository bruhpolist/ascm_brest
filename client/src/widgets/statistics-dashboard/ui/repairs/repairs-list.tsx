import { useMemo, useState } from 'react'
import { repairStatusTabs, type RepairStatus, type RepairTask } from '../../model/statistics-data'
import { RepairTaskCard } from './repair-task-card'

type RepairsListProps = {
  onEdit: (repair: RepairTask) => void
  repairs: RepairTask[]
}

export function RepairsList({ onEdit, repairs }: RepairsListProps) {
  const [activeStatus, setActiveStatus] = useState<RepairStatus>('planned')
  const filteredRepairs = useMemo(
    () => repairs.filter((repair) => repair.status === activeStatus),
    [activeStatus, repairs],
  )

  return (
    <section className="repairs-list motion-section">
      <div className="repairs-list__tabs" aria-label="Статус ремонтов">
        {repairStatusTabs.map((tab) => (
          <button
            className={tab.id === activeStatus ? 'repairs-list__tab repairs-list__tab--active' : 'repairs-list__tab'}
            key={tab.id}
            onClick={() => setActiveStatus(tab.id)}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="repairs-list__items motion-section" key={activeStatus}>
        {filteredRepairs.map((repair) => (
          <RepairTaskCard key={repair.id} onEdit={onEdit} repair={repair} />
        ))}
        {filteredRepairs.length === 0 ? <p className="repairs-list__empty">Работ в выбранном статусе нет</p> : null}
      </div>
    </section>
  )
}
