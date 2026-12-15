import { getRepairsMetrics } from '../../model/report-analytics'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../../../../features/auth/model/use-auth'
import { connectRealtime } from '../../../../../../shared/api/http'
import { defaultWorkspaceSettings, getWorkspaceSettings, type WorkspaceSettings } from '../../../../../../shared/api/profile-settings'
import { confirmRepair, createRepair, deleteRepair, getRepairs, setRepairStatus, updateRepair } from '../../api/repairs'
import { type AiStatisticsAnalysis, type RepairStatus, type RepairTask } from '../../model/statistics-data'
import { StatisticsPageHeader } from '../statistics-page-header'
import { RepairDetailsModal } from './repair-details-modal'
import { RepairFormModal } from './repair-form-modal'
import { RepairRecommendations } from './repair-recommendations'
import { RepairsList } from './repairs-list'
import { RepairsMetricCard } from './repairs-metric-card'

type RepairsTabProps = {
  analysis?: AiStatisticsAnalysis | null
}

export function RepairsTab({ analysis }: RepairsTabProps) {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [repairs, setRepairs] = useState<RepairTask[]>([])
  const [editingRepair, setEditingRepair] = useState<RepairTask | null>(null)
  const [prefillRepair, setPrefillRepair] = useState<Partial<RepairTask> | null>(null)
  const [detailsRepair, setDetailsRepair] = useState<RepairTask | null>(null)
  const [error, setError] = useState('')
  const [isModalOpen, setModalOpen] = useState(false)
  const [isLoading, setLoading] = useState(true)
  const [modalKey, setModalKey] = useState(0)
  const [settings, setSettings] = useState<WorkspaceSettings>(defaultWorkspaceSettings)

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
      void getWorkspaceSettings().then(setSettings).catch(() => undefined)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadRepairs])

  const userFullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ')
  const [userLastName = '', userFirstName = '', userMiddleName = ''] = userFullName.trim().split(/\s+/)
  const userShortName = [userLastName, `${userFirstName ? `${userFirstName[0]}.` : ''}${userMiddleName ? `${userMiddleName[0]}.` : ''}`].filter(Boolean).join(' ')
  const isInShift = useMemo(() => {
    const now = new Date()
    const day = now.getDay() === 0 ? 7 : now.getDay()
    if (!settings.workDays.includes(day)) return false

    const [startHours = 0, startMinutes = 0] = settings.shiftStart.split(':').map(Number)
    const [endHours = 0, endMinutes = 0] = settings.shiftEnd.split(':').map(Number)
    const currentMinutes = now.getHours() * 60 + now.getMinutes()
    const startTotal = startHours * 60 + startMinutes
    const endTotal = endHours * 60 + endMinutes

    return startTotal <= endTotal
      ? currentMinutes >= startTotal && currentMinutes <= endTotal
      : currentMinutes >= startTotal || currentMinutes <= endTotal
  }, [settings.shiftEnd, settings.shiftStart, settings.workDays])

  const isMyRepair = useCallback((repair: RepairTask) => {
    return Boolean(repair.executorName && [userFullName, userShortName].includes(repair.executorName))
  }, [userFullName, userShortName])

  const getRepairDateTime = useCallback((repair: RepairTask) => {
    const [day, month, year] = repair.date.split('.')
    const [startTime = '00:00'] = repair.time.split('-')
    return new Date(`${year}-${month}-${day}T${startTime}:00+03:00`)
  }, [])

  const compareRepairsByNearestDate = useCallback((left: RepairTask, right: RepairTask) => {
    const now = Date.now()
    const leftTime = getRepairDateTime(left).getTime()
    const rightTime = getRepairDateTime(right).getTime()
    const leftIsUpcoming = leftTime >= now
    const rightIsUpcoming = rightTime >= now

    if (leftIsUpcoming !== rightIsUpcoming) {
      return leftIsUpcoming ? -1 : 1
    }

    return leftIsUpcoming
      ? leftTime - rightTime
      : rightTime - leftTime
  }, [getRepairDateTime])

  const preparedRepairs = useMemo(() => {
    const now = Date.now()
    const hideCompletedBefore = now - settings.repairsHideCompletedOlderThanDays * 24 * 60 * 60 * 1000

    return repairs
      .filter((repair) => {
        if (settings.shiftOnlyMyRepairs && isInShift && !isMyRepair(repair)) return false
        if (repair.status === 'completed' && settings.repairsHideCompletedOlderThanDays > 0) {
          return getRepairDateTime(repair).getTime() >= hideCompletedBefore
        }
        return true
      })
      .sort((left, right) => {
        if (settings.repairsShowMineFirst) {
          const leftMine = isMyRepair(left) ? 0 : 1
          const rightMine = isMyRepair(right) ? 0 : 1
          if (leftMine !== rightMine) return leftMine - rightMine
        }

        return compareRepairsByNearestDate(left, right)
      })
  }, [compareRepairsByNearestDate, getRepairDateTime, isInShift, isMyRepair, repairs, settings])

  const upcomingRepairs = useMemo(() => {
    if (!settings.repairsStartNotificationsEnabled || settings.repairsNotifyBeforeMinutes <= 0) return []
    const now = Date.now()
    const notifyBeforeMs = settings.repairsNotifyBeforeMinutes * 60 * 1000

    return preparedRepairs.filter((repair) => {
      if (settings.repairsNotificationScope === 'mine' && !isMyRepair(repair)) return false
      if (repair.status === 'completed') return false
      const startsIn = getRepairDateTime(repair).getTime() - now
      return startsIn >= 0 && startsIn <= notifyBeforeMs
    })
  }, [getRepairDateTime, isMyRepair, preparedRepairs, settings.repairsNotificationScope, settings.repairsNotifyBeforeMinutes, settings.repairsStartNotificationsEnabled])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'repairs:changed') {
      void loadRepairs()
    }
  }), [loadRepairs])

  useEffect(() => {
    if (searchParams.get('action') === 'create-repair') {
      openCreateModal({
        equipment: searchParams.get('equipment') ?? '',
        impact: searchParams.get('impact') ?? '',
        priority: normalizeRepairPriority(searchParams.get('priority')),
        reason: searchParams.get('reason') ?? '',
        repairType: searchParams.get('repairType') ?? '',
        substation: searchParams.get('substation') ?? '',
      })
      setSearchParams((currentParams) => {
        const nextParams = new URLSearchParams(currentParams)
        nextParams.delete('action')
        nextParams.delete('equipment')
        nextParams.delete('impact')
        nextParams.delete('priority')
        nextParams.delete('reason')
        nextParams.delete('repairType')
        nextParams.delete('substation')
        return nextParams
      }, { replace: true })
    }
  }, [searchParams, setSearchParams])

  useEffect(() => {
    const requestedRepairId = searchParams.get('repairId')
    if (!requestedRepairId || isLoading) return
    const requestedRepair = repairs.find((repair) => repair.id === requestedRepairId)
    if (!requestedRepair) return

    const timeoutId = window.setTimeout(() => setDetailsRepair(requestedRepair), 0)
    return () => window.clearTimeout(timeoutId)
  }, [isLoading, repairs, searchParams])

  function normalizeRepairPriority(value: string | null): RepairTask['priority'] {
    if (value === 'Критический' || value === 'Высокий' || value === 'Средний' || value === 'Низкий') {
      return value
    }

    return 'Средний'
  }

  function openCreateModal(prefill: Partial<RepairTask> | null = null) {
    setEditingRepair(null)
    setPrefillRepair(prefill)
    setModalKey((currentKey) => currentKey + 1)
    setModalOpen(true)
  }

  function openEditModal(repair: RepairTask) {
    setEditingRepair(repair)
    setPrefillRepair(null)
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

  async function handleConfirm(repair: RepairTask) {
    await handleSetStatus(repair, 'in-progress')
  }

  async function handleSetStatus(repair: RepairTask, status: RepairStatus) {
    setError('')

    try {
      const confirmedRepair = status === 'in-progress' ? await confirmRepair(repair) : await setRepairStatus(repair, status)
      setRepairs((currentRepairs) => (
        currentRepairs.map((currentRepair) => (
          currentRepair.id === confirmedRepair.id ? confirmedRepair : currentRepair
        ))
      ))
      setDetailsRepair((currentRepair) => (
        currentRepair?.id === confirmedRepair.id ? confirmedRepair : currentRepair
      ))
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : 'Не удалось изменить статус ремонта')
    }
  }

  async function handleDelete(repair: RepairTask) {
    const isConfirmed = window.confirm(`Удалить ремонт ${repair.equipment} (${repair.substation})?`)

    if (!isConfirmed) {
      return
    }

    setError('')

    try {
      await deleteRepair(repair.id)
      setRepairs((currentRepairs) => currentRepairs.filter((currentRepair) => currentRepair.id !== repair.id))
      setDetailsRepair((currentRepair) => (currentRepair?.id === repair.id ? null : currentRepair))
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Не удалось удалить ремонт')
    }
  }

  function handleCommentAdded(repairId: string) {
    setRepairs((currentRepairs) => (
      currentRepairs.map((repair) => (
        repair.id === repairId
          ? { ...repair, commentsCount: (repair.commentsCount ?? 0) + 1 }
          : repair
      ))
    ))
    setDetailsRepair((currentRepair) => (
      currentRepair?.id === repairId
        ? { ...currentRepair, commentsCount: (currentRepair.commentsCount ?? 0) + 1 }
        : currentRepair
    ))
  }

  return (
    <section className="repairs-tab motion-section" aria-label="Планирование ремонтов">
      <StatisticsPageHeader
        actions={(
          <button className="repairs-tab__schedule-button" onClick={() => openCreateModal()} type="button">
            <Plus aria-hidden="true" size={16} strokeWidth={2} />
            Запланировать ремонт
          </button>
        )}
        subtitle="Журнал ремонтов и предложения ИИ по отчётным данным. Даты и работы требуют согласования."
        title="Планирование ремонтов"
      />

      <div className="repairs-metrics-grid">
        {getRepairsMetrics(isLoading || error ? undefined : repairs).map((metric) => (
          <RepairsMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <RepairRecommendations recommendations={analysis?.repairs?.recommendations?.length ? analysis.repairs.recommendations : undefined} />
      {error ? <p className="repairs-tab__error">{error}</p> : null}
      {upcomingRepairs.length > 0 ? (
        <p className="repairs-tab__loading">
          Скоро начнется ремонт: {upcomingRepairs.map((repair) => `${repair.equipment} (${repair.time})`).join(', ')}
        </p>
      ) : null}
      {isLoading ? (
        <p className="repairs-tab__loading">Загружаем ремонты...</p>
      ) : (
        <RepairsList
          onConfirm={handleConfirm}
          onDelete={handleDelete}
          onEdit={openEditModal}
          onOpenDetails={setDetailsRepair}
          onSetStatus={handleSetStatus}
          initialStatus={settings.repairsAutoFilterInProgress ? 'in-progress' : 'planned'}
          repairs={preparedRepairs}
        />
      )}

      <RepairFormModal
        isOpen={isModalOpen}
        key={modalKey}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        prefill={prefillRepair}
        repair={editingRepair}
      />

      <RepairDetailsModal
        commentTemplate={settings.repairsCommentTemplate}
        isOpen={Boolean(detailsRepair)}
        onClose={() => setDetailsRepair(null)}
        onCommentAdded={handleCommentAdded}
        repair={detailsRepair}
      />
    </section>
  )
}
