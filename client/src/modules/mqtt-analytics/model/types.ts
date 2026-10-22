import type { MetricLimits } from '../../../pages/mqtt-telemetry/api/mqtt'

export type AnalysisWarning = { severity: 'critical' | 'warning' | 'info'; code: string; message: string }
export type Point = { time: string; value: number; min: number; max: number; count: number; last?: number }
export type ForecastPoint = { time: string; value: number; lower: number; upper: number }
export type MqttMetricAnalysis = {
  topic: string; key: string; label: string; unit: string; limits: MetricLimits; points: Point[];
  sampleCount: number; lastValue: number | null; lastAt: string | null; min: number | null; max: number | null; average: number | null;
  cadenceSeconds: number | null; ageSeconds: number | null; stale: boolean | null; discrete: boolean; cumulative: boolean; ratePerHour: number | null;
  forecast: { points: ForecastPoint[]; reason: string | null; slopePerHour: number | null; horizonMinutes: number; residualStd: number | null; thresholdCrossingAt: string | null };
  latestState?: { value: string | number | boolean; previousValue: string | number | boolean | null; transitions: number } | null;
  warnings: AnalysisWarning[];
}
export type AiSeverity = 'critical' | 'warning' | 'info'
export type AiFinding = { origin?: 'rules'; title: string; severity: AiSeverity; metricIds: string[]; evidence: string[]; possibleCauses: string[]; actions: string[]; verification: string }
export type AiForecast = { sourceAt?: string | null; sourceValue?: number | null; metricId: string; status: 'available' | 'unavailable'; reason: string; points: Array<{ time: string; value: number }>; assumptions: string[] }
export type AiWeatherImpact = {
  summary: string;
  systemImpacts: Array<{ title: string; severity: AiSeverity; evidence: string; action: string; metricIds: string[] }>;
  factors: Array<{ factor: 'temperature' | 'humidity' | 'wind' | 'precipitation' | 'storm'; severity: AiSeverity; assessment: string; action: string; metricIds: string[] }>;
  limitations: string[];
}
export type AiReport = {
  summarySections?: Array<{ title: string; text: string }>;
  forecastWindow?: { period: 'day'; from: string; to: string };
  summary: string; warnings: Array<{ metricId: string | null; severity: AiSeverity; text: string }>; recommendations: string[]; limitations: string[];
  validationNotes?: string[]; version?: 2; findings?: AiFinding[];
  metricAssessments?: Array<{ origin?: 'rules'; metricId: string; status: 'critical' | 'attention' | 'observing' | 'no_data'; assessment: string }>;
  forecasts?: AiForecast[]; weatherImpact?: AiWeatherImpact | null; weatherSource?: { time: string; coLocated: boolean } | null;
}
export type SavedAiReport = { id: string; model: string; createdAt: string; sourceUntil: string; sourceLastAt: string; result: AiReport; outdated?: boolean }
export type MqttAnalysis = {
  generatedAt: string; from: string; to: string; period: 'hour' | 'day' | 'week'; topic?: string; forecastMinutes: number; bucketSeconds: number;
  counts: { messages: number; retained: number; ordinary: number }; metrics: MqttMetricAnalysis[]; aiConfigured: boolean; aiDestination: string; aiLatest: SavedAiReport | null;
}
export type MqttAiJob = { id: string; status: 'queued' | 'running' | 'completed' | 'failed'; triggerType: 'manual' | 'scheduled'; createdAt: string; startedAt: string | null; finishedAt: string | null; analysisId: string | null; error: string | null }
export type MqttAiStatus = { job: MqttAiJob | null; report: SavedAiReport | null; schedule: { enabled: boolean; configured: boolean; timezone: string; hours: number[]; nextRunAt: string | null; weatherConfigured: boolean; weatherCoLocated: boolean } }
