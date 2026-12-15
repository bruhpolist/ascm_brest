import { useEffect, useState } from 'react'
import { getRepairs } from '../../api/repairs'
import { connectRealtime } from '../../../../../../shared/api/http'
import { getRepairsMetrics } from '../../model/report-analytics'
import type { RepairTask } from '../../model/statistics-data'
import { RepairsMetricCard } from './repairs-metric-card'
export function RepairMetricWidget({ index }: { index: number }) {
  const [repairs, setRepairs] = useState<RepairTask[]>()
  useEffect(() => {
    let mounted = true
    const load = () => { void getRepairs().then(data => { if (mounted) setRepairs(data) }).catch(() => { if (mounted) setRepairs(undefined) }) }
    load()
    const close = connectRealtime(event => { if (event.type === 'repairs:changed') load() })
    return () => { mounted = false; close() }
  }, [])
  return <RepairsMetricCard metric={getRepairsMetrics(repairs)[index]} />
}
