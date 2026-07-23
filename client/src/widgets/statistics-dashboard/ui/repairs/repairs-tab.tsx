import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { connectRealtime } from '../../../../shared/api/http'
import { createRepair, getRepairs, updateRepair } from '../../api/repairs'
import { repairTasks, repairsMetrics, type RepairTask } from '../../model/statistics-data'
import { StatisticsPageHeader } from '../statistics-page-header'
import { RepairFormModal } from './repair-form-modal'
import { RepairRecommendations } from './repair-recommendations'
import { RepairsList } from './repairs-list'
import { RepairsMetricCard } from './repairs-metric-card'

export function RepairsTab() {
  const [repairs, setRepairs] = useState<RepairTask[]>(repairTasks)
  const [editingRepair, setEditingRepair] = useState<RepairTask | null>(null)
  const [error, setError] = useState('')
  const [isModalOpen, setModalOpen] = useState(false)
  const [isLoading, setLoading] = useState(true)
  const [modalKey, setModalKey] = useState(0)

  const loadRepairs = useCallback(() => {
    setError('')

    return getRepairs()
      .then(setRepairs)
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить ремонты')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadRepairs()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadRepairs])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'repairs:changed') {
      void loadRepairs()
    }
  }), [loadRepairs])

  function openCreateModal() {
    setEditingRepair(null)
    setModalKey((currentKey) => currentKey + 1)
    setModalOpen(true)
  }

  function openEditModal(repair: RepairTask) {
    setEditingRepair(repair)
    setModalKey((currentKey) => currentKey + 1)
    setModalOpen(true)
  }

  async function handleSubmit(repair: RepairTask) {
    const savedRepair = editingRepair ? await updateRepair(repair) : await createRepair(repair)

    setRepairs((currentRepairs) => {
      const exists = currentRepairs.some((currentRepair) => currentRepair.id === savedRepair.id)
      return exists
        ? currentRepairs.map((currentRepair) => (currentRepair.id === savedRepair.id ? savedRepair : currentRepair))
        : [savedRepair, ...currentRepairs]
    })
  }

  return (
    <section className="repairs-tab motion-section" aria-label="Планирование ремонтов">
      <StatisticsPageHeader
        actions={(
          <button className="repairs-tab__schedule-button" onClick={openCreateModal} type="button">
            <Plus aria-hidden="true" size={16} strokeWidth={2} />
            Запланировать ремонт
          </button>
        )}
        subtitle="Оптимальное расписание с учётом нагрузки и погоды"
        title="Планирование ремонтов"
      />

      <div className="repairs-metrics-grid">
        {repairsMetrics.map((metric) => (
          <RepairsMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <RepairRecommendations />
      {error ? <p className="repairs-tab__error">{error}</p> : null}
      {isLoading ? <p className="repairs-tab__loading">Загружаем ремонты...</p> : <RepairsList onEdit={openEditModal} repairs={repairs} />}

      <RepairFormModal
        isOpen={isModalOpen}
        key={modalKey}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        repair={editingRepair}
      />
    </section>
  )
}
