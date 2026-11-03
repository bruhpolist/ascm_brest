import { apiFetch } from '../../../../../shared/api/http'
import type { AiAnalysisRecord } from '../model/statistics-data'

export function getLatestAiAnalysis() {
  return apiFetch<AiAnalysisRecord | null>('/analytics/ai-analysis/latest')
}

export function runAiAnalysis() {
  return apiFetch<{ job: AiJob }>('/analytics/ai-analysis/run', {
    method: 'POST',
  })
}

export type AiJob = {
  id: string
  status: 'queued' | 'running' | 'completed' | 'failed'
  errorMessage?: string | null
}
export type AiStatus = {
  job: AiJob | null
  configured: boolean
  schedule: {
    enabled: boolean
    nextRunAt: string
    timezone: string
    hours: number[]
  }
}
export function getAiStatus() {
  return apiFetch<AiStatus>('/analytics/ai-analysis/status')
}
