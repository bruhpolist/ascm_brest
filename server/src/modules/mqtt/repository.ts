import { normalizeLoraMessage } from './lora.js'
import { buildDeviceState, describeMetric, historyRange, excludedLoraDeviceTopics, isVisibleLoraDevice, type HistoryPeriod } from './telemetry.js'
import { db } from '../../db.js'
import { shouldStoreMqttMessage, type MqttMessage } from './message.js'
import { loraTopicPattern } from './topics.js'
import { getMetricSettings } from './settings.js'
import { exceedsCritical } from './limits.js'

export async function storeMessage(message: MqttMessage) {
  if (!shouldStoreMqttMessage(message.topic, message.rawPayload)) return
  const normalized = normalizeLoraMessage(message)
  // Входящее сообщение и текущее состояние обновляются одним SQL-запросом атомарно.
  await db.query(`
    with inserted as (
      insert into mqtt_messages (topic, raw_payload, encoding, parsed_payload, qos, retained, received_at, device_topic, telemetry_payload)
      values ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9::jsonb)
      returning id, device_topic, telemetry_payload, received_at, retained
    )
    insert into mqtt_device_states (topic, payload, field_times, received_at, retained, last_message_id)
    select i.device_topic,
      case when jsonb_typeof(i.telemetry_payload) = 'object' then jsonb_strip_nulls(i.telemetry_payload) else '{}'::jsonb end,
      coalesce((select jsonb_object_agg(f.key, i.received_at) from jsonb_each(
        case when jsonb_typeof(i.telemetry_payload) = 'object' then i.telemetry_payload else '{}'::jsonb end
      ) f where f.value <> 'null'::jsonb), '{}'::jsonb), i.received_at, i.retained, i.id
    from inserted i
    on conflict (topic) do update set
      payload = mqtt_device_states.payload || excluded.payload,
      field_times = mqtt_device_states.field_times || excluded.field_times,
      received_at = excluded.received_at, retained = excluded.retained, last_message_id = excluded.last_message_id
    where mqtt_device_states.last_message_id < excluded.last_message_id
  `, [message.topic, message.rawPayload, message.encoding, JSON.stringify(message.parsedPayload),
    message.qos, message.retained, message.receivedAt, normalized.deviceTopic, JSON.stringify(normalized.payload)])
  return normalized.deviceTopic
}

export type MessagePageOptions = { limit: number; topic?: string; before?: string; search?: string; from?: string; to?: string }
const messageColumns = `id::text, topic, device_topic as "deviceTopic", telemetry_payload as "telemetryPayload", raw_payload as "rawPayload", encoding, parsed_payload as "parsedPayload", qos, retained, received_at as "receivedAt"`

export async function listMessagePage(options: MessagePageOptions) {
  const filter = `topic ~ $1 and ($2::text is null or topic = $2 or device_topic = $2)
    and ($3::bigint is null or id < $3)
    and ($4::text is null or position(lower($4) in lower(topic || ' ' || coalesce(telemetry_payload::text, '') || ' ' || coalesce(parsed_payload::text, raw_payload))) > 0)
    and ($5::timestamptz is null or received_at >= $5)
    and ($6::timestamptz is null or received_at <= $6)`
  const values = [loraTopicPattern, options.topic ?? null, options.before ?? null, options.search || null, options.from ?? null, options.to ?? null]
  const result = await db.query(`select ${messageColumns},
    (select p.parsed_payload from mqtt_messages p where p.topic = m.topic and coalesce(p.device_topic, p.topic) = coalesce(m.device_topic, m.topic) and p.id < m.id order by p.id desc limit 1) as "previousPayload"
    from mqtt_messages m where ${filter} order by m.id desc limit $7`, [...values, options.limit + 1])
  const hasMore = result.rows.length > options.limit
  const messages = result.rows.slice(0, options.limit)
  return { messages, hasMore, nextCursor: hasMore ? String(messages.at(-1)!.id) : null }
}

export async function getDeviceStates(topic?: string) {
  const result = await db.query(`
    select topic, payload, field_times as "fieldTimes", received_at as "receivedAt", retained
    from mqtt_device_states where topic ~ $1 and ($2::text is null or topic = $2) order by topic
  `, [loraTopicPattern, topic ?? null])
  const settings = await getMetricSettings()
  return result.rows.map((row) => buildDeviceState({ ...row, receivedAt: new Date(row.receivedAt).toISOString() })).filter(isVisibleLoraDevice)
    .map((device) => ({ ...device, fields: device.fields.map((field) => {
      const limits = settings.find((s) => s.topic === device.topic && s.key === field.key)
      return { ...field, limits, isCritical: exceedsCritical(field.numericValue ?? field.value, limits) }
    }) }))
}

export async function getTelemetryHistory(period: HistoryPeriod, end: Date, topic?: string, start?: Date) {
  const range = historyRange(period, end, start)
  const result = await db.query<{
    topic: string; rawKey: string; time: Date; average: string; min: string; max: string; count: number
  }>(`
    select m.device_topic as topic, f.key as "rawKey",
      to_timestamp(floor(extract(epoch from m.received_at) / $4) * $4) as time,
      avg((f.value #>> '{}')::numeric)::text as average,
      min((f.value #>> '{}')::numeric)::text as min,
      max((f.value #>> '{}')::numeric)::text as max, count(*)::int as count
    from mqtt_messages m
    cross join lateral jsonb_each(case when jsonb_typeof(m.telemetry_payload) = 'object' then m.telemetry_payload else '{}'::jsonb end) f
    where m.topic ~ $1 and m.received_at >= $2 and m.received_at <= $3
      and ($5::text is null or (m.device_topic = $5 or m.topic = $5)) and jsonb_typeof(f.value) = 'number'
      and lower(m.device_topic) <> all($6::text[])
    group by m.device_topic, f.key, time order by time
  `, [loraTopicPattern, range.from, range.to, range.bucketSeconds, topic ?? null, excludedLoraDeviceTopics])
  const series = new Map<string, { topic: string; key: string; label: string; unit: string; points: Array<{ time: string; average: number; min: number; max: number; count: number }> }>()
  for (const row of result.rows) {
    const metric = describeMetric(row.rawKey, row.topic)
    if (!metric?.chart) continue
    const point = { time: new Date(row.time).toISOString(), average: Number(row.average), min: Number(row.min), max: Number(row.max), count: row.count }
    if (![point.average, point.min, point.max].every(Number.isFinite)) continue
    const key = `${row.topic}\0${metric.key}`
    const item = series.get(key) ?? { topic: row.topic, key: metric.key, label: metric.label, unit: metric.unit, points: [] }
    item.points.push(point)
    series.set(key, item)
  }
  return { ...range, series: [...series.values()] }
}
