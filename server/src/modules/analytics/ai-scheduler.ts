import { isStatisticsAiConfigured } from '../../config.js'
import {
  enqueueStatisticsAi,
  processStatisticsAiJob,
  getAnalysisSchedule,
  isAnalysisDue,
} from './ai-jobs.js'

export function startStatisticsAiAnalysisScheduler() {
  let stopped = false
  let busy = false

  async function tick() {
    if (stopped || busy || !isStatisticsAiConfigured()) return
    busy = true
    try {
      if (isAnalysisDue(new Date(), await getAnalysisSchedule())) await enqueueStatisticsAi('scheduled')
      if (!stopped) await processStatisticsAiJob()
    } catch {
      console.error(
        '[Analytics AI] Не удалось обработать задание; повтор через 5 секунд',
      )
    } finally {
      busy = false
    }
  }

  const intervalId = setInterval(() => {
    void tick()
  }, 5_000)

  void tick()

  return () => {
    stopped = true
    clearInterval(intervalId)
  }
}
