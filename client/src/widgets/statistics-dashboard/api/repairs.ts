import { apiFetch } from '../../../shared/api/http'
import type { RepairTask } from '../model/statistics-data'

export function getRepairs() {
  return apiFetch<RepairTask[]>('/repairs')
}

export function createRepair(repair: RepairTask) {
  return apiFetch<RepairTask>('/repairs', {
    method: 'POST',
    json: repair,
  })
}

export function updateRepair(repair: RepairTask) {
  return apiFetch<RepairTask>(`/repairs/${repair.id}`, {
    method: 'PUT',
    json: repair,
  })
}
