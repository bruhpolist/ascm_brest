export type MqttStatus = {
  topic: string; enabled: boolean; connected: boolean; subscribed: boolean
  lastMessageAt: string | null; lastStoredAt: string | null; lastError: string | null
}
export type MqttMessage = {
  id: string; topic: string; rawPayload: string; parsedPayload: unknown; previousPayload?: unknown; deviceTopic?: string; telemetryPayload?: unknown
  encoding: string; receivedAt: string; qos: number; retained: boolean
}
export type MqttInbox = { status: MqttStatus; messages: MqttMessage[]; hasMore: boolean; nextCursor: string | null }
export type MetricLimits = { min: number | null; max: number | null; critical: number | null; criticalDirection: 'above' | 'below' }
export type MqttMetricSetting = MetricLimits & { topic: string; key: string; label: string; unit: string; deviceName: string; currentValue: number | null; updatedAt: string; retained: boolean; isCritical: boolean }
export type DeviceField = { key: string; label: string; unit: string; value: number | string; updatedAt: string; chart: boolean; numericValue?: number; limits?: MetricLimits; isCritical?: boolean }
export type DeviceState = { topic: string; deviceId: string; name: string; lastReceivedAt: string; retained: boolean; fields: DeviceField[]; senderTime?: string }
export type DevicesResponse = { devices: DeviceState[]; status: MqttStatus }
export type HistoryPeriod = '15m' | 'hour' | '6h' | 'day' | 'week' | 'month' | 'custom'
export type HistoryPoint = { time: string; average: number; min: number; max: number; count: number }
export type HistorySeries = { topic: string; key: string; label: string; unit: string; points: HistoryPoint[] }
export type TelemetryHistory = { from: string; to: string; bucketSeconds: number; series: HistorySeries[] }
