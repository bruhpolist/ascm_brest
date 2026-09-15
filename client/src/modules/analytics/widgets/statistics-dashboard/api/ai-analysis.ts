import { apiFetch } from '../../../../../shared/api/http'
import type { AiAnalysisRecord } from '../model/statistics-data'

export function getLatestAiAnalysis() {
  return apiFetch<AiAnalysisRecord | null>('/analytics/ai-analysis/latest')
}

export function runAiAnalysis() {
  return apiFetch<AiAnalysisRecord>('/analytics/ai-analysis/run', {
    method: 'POST',
  })
}
