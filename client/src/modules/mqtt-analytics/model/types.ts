import type { MetricLimits } from '../../../pages/mqtt-telemetry/api/mqtt'

export type AnalysisWarning = { severity: 'critical' | 'warning' | 'info'; code: string; message: string }
export type Point = { time: string; value: number; min: number; max: number; count: number; last?: number }
export type ForecastPoint = { time: string; value: number; lower: number; upper: number }
export type MqttMetricAnalysis = {
  topic: string; key: string; label: string; unit: string; limits: MetricLimits; points: Point[];
  sampleCount: number; lastValue: number | null; lastAt: string | null; min: number | null; max: number | null; average: number | null;
  cadenceSeconds: number | null; ageSeconds: number | null; stale: boolean | null; discrete: boolean; cumulative: boolean; ratePerHour: number | null;
  forecast: { points: ForecastPoint[]; reason: string | null; slopePerHour: number | null; horizonMinutes: number; residualStd: number | null; thresholdCrossingAt: string | null };
  warnings: AnalysisWarning[];
}
export type AiReport = { summary: string; warnings: Array<{ metricId: string | null; severity: 'critical' | 'warning' | 'info'; text: string }>; recommendations: string[]; limitations: string[] }
export type SavedAiReport = { id: string; model: string; createdAt: string; sourceUntil: string; sourceLastAt: string; result: AiReport; outdated?: boolean }
export type MqttAnalysis = {
  generatedAt: string; from: string; to: string; period: 'hour' | 'day' | 'week'; topic?: string; forecastMinutes: number; bucketSeconds: number;
  counts: { messages: number; retained: number; ordinary: number }; metrics: MqttMetricAnalysis[]; aiConfigured: boolean; aiDestination: string; aiLatest: SavedAiReport | null;
}
