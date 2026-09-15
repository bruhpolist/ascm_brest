import { hasCompletedAnalysisForDate, runStatisticsAiAnalysis } from './ai-statistics.js'
import { broadcastRealtime } from '../../realtime.js'

function getMinskScheduleParts() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
    minute: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Minsk',
    year: 'numeric',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    hour: Number(values.hour),
    minute: Number(values.minute),
  }
}

export function startStatisticsAiAnalysisScheduler() {
  let isRunning = false

  async function tick() {
    const now = getMinskScheduleParts()

    if (now.hour !== 20 || now.minute !== 0 || isRunning) {
      return
    }

    if (await hasCompletedAnalysisForDate()) {
      return
    }

    isRunning = true

    try {
      await runStatisticsAiAnalysis('scheduled')
      broadcastRealtime({ type: 'warnings:changed' })
      broadcastRealtime({ type: 'statistics-ai-analysis:changed' })
    } catch (error) {
      console.error('Не удалось выполнить плановый ИИ-анализ статистики')
      console.error(error)
      broadcastRealtime({ type: 'statistics-ai-analysis:changed' })
    } finally {
      isRunning = false
    }
  }

  const intervalId = setInterval(() => {
    void tick()
  }, 60_000)

  void tick()

  return () => clearInterval(intervalId)
}
