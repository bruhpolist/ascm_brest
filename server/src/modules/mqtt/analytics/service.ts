import { db } from '../../../db.js'
import { config } from '../../../config.js'
import { createHash } from 'node:crypto'
import { getMetricInventory } from '../settings.js'
import { describeMetric, excludedLoraDeviceTopics } from '../telemetry.js'
import { analyseMetric, type SamplePoint } from './model.js'

export const analysisPeriods = { hour: 3600, day: 86400, week: 604800 } as const
export type AnalysisPeriod = keyof typeof analysisPeriods
export type AnalysisOptions = { period: AnalysisPeriod; topic?: string; forecastMinutes: number }
export function analysisFingerprint(metrics: Array<ReturnType<typeof analyseMetric>>) {
  return createHash('sha256').update(JSON.stringify(metrics.map(m => ({ topic: m.topic, key: m.key,
    lastAt: m.lastAt, lastValue: m.lastValue, limits: m.limits, stale: m.stale, count: m.sampleCount,
    min: m.min, max: m.max, average: m.average, warnings: m.warnings.map(w => w.code) })))).digest('hex')
}

export async function getMqttAnalysis(options: AnalysisOptions, now = new Date()) {
  const from = new Date(now.getTime() - analysisPeriods[options.period] * 1000)
  const bucketSeconds = options.period === 'week' ? 1800 : options.period === 'day' ? 300 : 10
  const [inventory, result, counts, latest] = await Promise.all([
    getMetricInventory(),
    db.query<{ topic: string; rawKey: string; time: Date; average: string; min: string; max: string; last: string; count: number; cadence: number | null; reset: boolean }>(`
      with samples as (
        select m.id,m.device_topic as topic,f.key,(f.value #>> '{}')::numeric as value,m.received_at,
          lag((f.value #>> '{}')::numeric) over(partition by m.device_topic,f.key order by m.received_at,m.id) as previous_value,
          extract(epoch from m.received_at-lag(m.received_at) over(partition by m.device_topic,f.key order by m.received_at,m.id)) as gap
        from mqtt_messages m cross join lateral jsonb_each(
          case when jsonb_typeof(m.telemetry_payload)='object' then m.telemetry_payload else '{}'::jsonb end) f
        where m.topic ~ '(^|/)lora(/|$)' and not m.retained and m.received_at >= $1 and m.received_at <= $2
          and ($3::text is null or m.device_topic=$3) and lower(m.device_topic) <> all($5::text[])
          and jsonb_typeof(f.value)='number'
      ), cadence as (select topic,key,percentile_cont(0.5) within group(order by gap) filter(where gap>0) as seconds from samples group by topic,key)
      select s.topic,s.key as "rawKey",max(s.received_at) as time,avg(s.value)::text as average,
        min(s.value)::text as min,max(s.value)::text as max,(array_agg(s.value order by s.received_at desc,s.id desc))[1]::text as last,
        count(*)::int as count,max(c.seconds) as cadence,bool_or(s.value<s.previous_value) as reset
      from samples s join cadence c on c.topic=s.topic and c.key=s.key
      group by s.topic,s.key,floor(extract(epoch from s.received_at)/$4) order by time`,
    [from.toISOString(), now.toISOString(), options.topic ?? null, bucketSeconds, excludedLoraDeviceTopics]),
    db.query(`select count(*)::int as messages,count(*) filter(where retained)::int as retained,
      count(*) filter(where not retained)::int as ordinary from mqtt_messages
      where topic ~ '(^|/)lora(/|$)' and received_at >= $1 and received_at <= $2
      and ($3::text is null or device_topic=$3) and lower(device_topic) <> all($4::text[])`,
    [from.toISOString(), now.toISOString(), options.topic ?? null, excludedLoraDeviceTopics]),
    db.query(`select id::text,model,result,created_at as "createdAt",source_last_at as "sourceLastAt",source_until as "sourceUntil",input_summary->>'fingerprint' as fingerprint
      from mqtt_ai_analyses where period=$1 and topic is not distinct from $2::text and forecast_minutes=$3 order by id desc limit 1`,
    [options.period, options.topic ?? null, options.forecastMinutes]),
  ])
  const byMetric = new Map<string, { points: SamplePoint[]; cadence: number | null }>()
  for (const row of result.rows) {
    const definition = describeMetric(row.rawKey, row.topic)
    // Числовые состояния оставляем в сводке, но не прогнозируем.
    const key = definition?.key ?? row.rawKey
    if (!definition && !['socket_status', 'position', 'alarm', 'buzzer', 'tamper', 'pir'].includes(key)) continue
    const point = { time: new Date(row.time).toISOString(), value: Number(row.average), min: Number(row.min), max: Number(row.max), last: Number(row.last), count: row.count, reset: row.reset }
    if (![point.value, point.min, point.max, point.last].every(Number.isFinite)) continue
    const id = `${row.topic}\0${key}`
    const item = byMetric.get(id) ?? { points: [], cadence: row.cadence === null ? null : Number(row.cadence) }
    item.points.push(point); byMetric.set(id, item)
  }
  const metrics = inventory.filter(item => !options.topic || item.topic === options.topic).map(item => {
    const series = byMetric.get(`${item.topic}\0${item.key}`)
    return analyseMetric({ ...item, limits: { min: item.min, max: item.max, critical: item.critical, criticalDirection: item.criticalDirection }, points: series?.points ?? [], now: now.toISOString(),
      forecastMinutes: options.forecastMinutes, cadenceSeconds: series?.cadence,
      discrete: !describeMetric(item.key, item.topic)?.chart })
  })
  return { generatedAt: now.toISOString(), from: from.toISOString(), to: now.toISOString(), ...options, bucketSeconds,
    counts: counts.rows[0], metrics, aiConfigured: Boolean(config.openRouterApiKey),
    aiDestination: new URL(config.openRouterBaseUrl).origin,
    aiLatest: latest.rows[0] ? { ...latest.rows[0], outdated: latest.rows[0].fingerprint !== analysisFingerprint(metrics) } : null }
}

export type MqttAnalysis = Awaited<ReturnType<typeof getMqttAnalysis>>
