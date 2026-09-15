import { apiFetch } from '../../../../../shared/api/http'
import type { WarningAlert } from '../model/statistics-data'

export function getWarnings() {
  return apiFetch<WarningAlert[]>('/warnings')
}

export function updateWarningActive(id: string, active: boolean) {
  return apiFetch<WarningAlert>(`/warnings/${id}`, {
    method: 'PATCH',
    json: { active },
  })
}
