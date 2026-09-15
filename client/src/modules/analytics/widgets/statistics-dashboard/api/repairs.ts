import { apiFetch } from '../../../../../shared/api/http'
import type { RepairComment, RepairStatus, RepairTask } from '../model/statistics-data'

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

export function deleteRepair(id: string) {
  return apiFetch<void>(`/repairs/${id}`, {
    method: 'DELETE',
  })
}

export function confirmRepair(repair: RepairTask) {
  return setRepairStatus(repair, 'in-progress')
}

export function setRepairStatus(repair: RepairTask, status: RepairStatus) {
  return updateRepair({
    ...repair,
    status,
  })
}

export function getRepairComments(repairId: string) {
  return apiFetch<RepairComment[]>(`/repairs/${repairId}/comments`)
}

export function createRepairComment(repairId: string, message: string) {
  return apiFetch<RepairComment>(`/repairs/${repairId}/comments`, {
    method: 'POST',
    json: { message },
  })
}
