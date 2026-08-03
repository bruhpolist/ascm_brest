import { useEffect, useMemo, useState } from 'react'
import { repairStatusTabs, type RepairStatus, type RepairTask } from '../../model/statistics-data'
import { RepairTaskCard } from './repair-task-card'

type RepairsListProps = {
  initialStatus?: RepairStatus
  onConfirm: (repair: RepairTask) => void
  onDelete: (repair: RepairTask) => void
  onEdit: (repair: RepairTask) => void
  onOpenDetails: (repair: RepairTask) => void
  onSetStatus: (repair: RepairTask, status: RepairStatus) => void
  repairs: RepairTask[]
}

export function RepairsList({ initialStatus = 'planned', onConfirm, onDelete, onEdit, onOpenDetails, onSetStatus, repairs }: RepairsListProps) {
  const [activeStatus, setActiveStatus] = useState<RepairStatus>(initialStatus)
  useEffect(() => {
    setActiveStatus(initialStatus)
  }, [initialStatus])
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
          <RepairTaskCard
            key={repair.id}
            onConfirm={onConfirm}
            onDelete={onDelete}
            onEdit={onEdit}
            onOpenDetails={onOpenDetails}
            onSetStatus={onSetStatus}
            repair={repair}
          />
        ))}
        {filteredRepairs.length === 0 ? <p className="repairs-list__empty">Работ в выбранном статусе нет</p> : null}
      </div>
    </section>
  )
}
