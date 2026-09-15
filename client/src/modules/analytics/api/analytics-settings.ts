import { apiFetch } from '../../../shared/api/http'
import type { AnalyticsModuleSettings } from '../model/analytics-config'

export function getAnalyticsSettings() {
  return apiFetch<AnalyticsModuleSettings>('/analytics/settings')
}

export function updateAnalyticsSettings(settings: AnalyticsModuleSettings) {
  return apiFetch<AnalyticsModuleSettings>('/analytics/settings', {
    json: settings,
    method: 'PUT',
  })
}
