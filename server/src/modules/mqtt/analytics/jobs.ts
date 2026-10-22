import { createHash } from 'node:crypto'
import { db } from '../../../db.js'
import { config } from '../../../config.js'
import { broadcastRealtime } from '../../../realtime.js'
import { runMqttAi, type AiWeatherRequest } from './ai.js'
import type { AnalysisOptions } from './service.js'

export const mqttAiScheduleHours = [0, 3, 6, 9, 12, 15, 18, 21]
export const mqttAiTimezone = 'Europe/Minsk'
// Minsk is UTC+3; its three-hour boundaries coincide with these UTC boundaries.
export function mqttAiScheduleSlot(now = new Date()) { return new Date(Math.floor(now.getTime() / 10800000) * 10800000) }
const changed = () => broadcastRealtime({ type: 'mqtt:ai-changed' })
export type MqttAiJob = { id: string; status: 'queued' | 'running' | 'completed' | 'failed'; triggerType: string; createdAt: string; startedAt: string | null; finishedAt: string | null; analysisId: string | null; error: string | null }
const jobColumns = `id::text,status,trigger_type as "triggerType",created_at as "createdAt",started_at as "startedAt",finished_at as "finishedAt",analysis_id::text as "analysisId",error`

export async function getMqttAiSchedule() {
  const result = await db.query('select enabled, weather_location as "weatherLocation", updated_at as "updatedAt" from mqtt_ai_schedule where id=true')
  return result.rows[0] as { enabled: boolean; weatherLocation: AiWeatherRequest | null; updatedAt: string }
}
export async function saveMqttAiSchedule(input: { enabled?: boolean; weatherLocation?: AiWeatherRequest | null }) {
  await db.query(`update mqtt_ai_schedule set enabled=coalesce($1::boolean,enabled),
    weather_location=case when $2::boolean then $3::jsonb else weather_location end,updated_at=now() where id=true`,
    [input.enabled ?? null, input.weatherLocation !== undefined, JSON.stringify(input.weatherLocation ?? null)])
  changed()
}
export async function getMqttAiStatus(options: AnalysisOptions) {
  const [schedule, result] = await Promise.all([getMqttAiSchedule(), db.query<MqttAiJob>(`select ${jobColumns} from mqtt_ai_jobs
    where period=$1 and topic is not distinct from $2::text and forecast_minutes=$3 order by mqtt_ai_jobs.id desc limit 1`, [options.period, options.topic ?? null, options.forecastMinutes])])
  const job = result.rows[0] ?? null
  const report = job?.analysisId ? (await db.query(`select id::text,model,result,created_at as "createdAt",source_until as "sourceUntil",source_last_at as "sourceLastAt"
    from mqtt_ai_analyses where id=$1`, [job.analysisId])).rows[0] : null
  return { job, report, schedule: { enabled: schedule.enabled, configured: Boolean(config.openRouterApiKey), timezone: mqttAiTimezone,
    hours: mqttAiScheduleHours, nextRunAt: schedule.enabled ? new Date(mqttAiScheduleSlot().getTime() + 10800000).toISOString() : null,
    weatherConfigured: !!schedule.weatherLocation, weatherCoLocated: schedule.weatherLocation?.coLocated ?? false, updatedAt: schedule.updatedAt } }
}
export async function enqueueMqttAi(options: AnalysisOptions, weather: AiWeatherRequest | undefined, trigger: 'manual' | 'scheduled', slot?: Date) {
  if (!config.openRouterApiKey) throw new Error('ИИ не настроен на сервере')
  if (slot) {
    const previous = await db.query<MqttAiJob>(`select ${jobColumns} from mqtt_ai_jobs where scheduled_slot=$1`, [slot])
    if (previous.rows[0]) return { job: previous.rows[0], deduplicated: true }
  }
  const scopeKey = createHash('sha256').update(JSON.stringify({ ...options, topic: options.topic ?? null, weather: weather ?? null })).digest('hex')
  const inserted = await db.query<MqttAiJob>(`insert into mqtt_ai_jobs(trigger_type,scheduled_slot,period,topic,forecast_minutes,weather_request,scope_key)
    values($1,$2,$3,$4,$5,$6::jsonb,$7) on conflict do nothing returning ${jobColumns}`,
    [trigger, slot ?? null, options.period, options.topic ?? null, options.forecastMinutes, JSON.stringify(weather ?? null), scopeKey])
  const active = inserted.rows[0] ?? (await db.query<MqttAiJob>(`select ${jobColumns} from mqtt_ai_jobs where (scope_key=$1 and status in ('queued','running')) or scheduled_slot=$2 order by (scheduled_slot=$2) desc nulls last,mqtt_ai_jobs.id desc limit 1`, [scopeKey, slot ?? null])).rows[0]
  if (!active) return enqueueMqttAi(options, weather, trigger, slot)
  if (slot && !inserted.rows.length) {
    await db.query('update mqtt_ai_jobs set scheduled_slot=$1 where id=$2 and scheduled_slot is null', [slot, active.id])
  }
  if (inserted.rows.length || slot) changed()
  return { job: active, deduplicated: !inserted.rows.length }
}

export async function enqueueMqttAiScheduledSlot(now = new Date()) {
  if (!config.openRouterApiKey) return
  const schedule = await getMqttAiSchedule()
  if (!schedule.enabled) return
  return enqueueMqttAi({ period: 'day', forecastMinutes: 60 }, schedule.weatherLocation ?? undefined, 'scheduled', mqttAiScheduleSlot(now))
}

let draining = false
export async function processNextMqttAiJob(execute: typeof runMqttAi = runMqttAi) {
  if (draining) return
  draining = true
  const connection = await db.connect().catch(error => { draining = false; throw error })
  let locked = false
  try {
    locked = (await connection.query('select pg_try_advisory_lock(22102026, 1010) as locked')).rows[0].locked
    if (!locked) return
    // Owning the advisory lock proves no other queue worker can still own a running job.
    await connection.query(`update mqtt_ai_jobs set status='queued',lease_until=null,error='Восстановлено после прерывания фонового процесса'
      where status='running' and attempts < 3`)
    await connection.query(`update mqtt_ai_jobs set status='failed',finished_at=now(),weather_request=null,error='Превышено число восстановлений фонового задания'
      where status='running' and attempts >= 3`)
    const result = await connection.query(`update mqtt_ai_jobs set status='running',started_at=now(),attempts=attempts+1,
      lease_until=now()+($1::text||' milliseconds')::interval,error=null where id=(
        select id from mqtt_ai_jobs where status='queued' order by created_at,id for update skip locked limit 1)
      returning id,period,topic,forecast_minutes as "forecastMinutes",weather_request as weather`, [config.openRouterTimeoutMs + 120000])
    const job = result.rows[0]
    if (!job) return
    changed()
    try {
      const report = await execute({ period: job.period, forecastMinutes: job.forecastMinutes, ...(job.topic ? { topic: job.topic } : {}) }, job.weather ?? undefined, true) as { id: string }
      await connection.query(`update mqtt_ai_jobs set status='completed',analysis_id=$2,finished_at=now(),lease_until=null,weather_request=null where id=$1`, [job.id, report.id])
    } catch (error) {
      await connection.query(`update mqtt_ai_jobs set status='failed',error=$2,finished_at=now(),lease_until=null,weather_request=null where id=$1`,
        [job.id, error instanceof Error ? error.message.slice(0, 2000) : 'Не удалось выполнить ИИ-анализ'])
    }
    changed()
  } finally {
    if (locked) await connection.query('select pg_advisory_unlock(22102026, 1010)').catch(() => undefined)
    connection.release(); draining = false
  }
}
export function startMqttAiWorkers() {
  let stopped = false, scheduling = false
  const safely = (work: Promise<unknown>) => { void work.catch(error => console.error('[MQTT AI]', error instanceof Error ? error.message : 'Ошибка фонового анализа')) }
  async function schedule() {
    if (stopped || scheduling) return
    scheduling = true
    try { await enqueueMqttAiScheduledSlot() } finally { scheduling = false }
  }
  const jobsTimer = setInterval(() => { if (!stopped) safely(processNextMqttAiJob()) }, 5000)
  const scheduleTimer = setInterval(() => safely(schedule()), 30000)
  safely(schedule())
  safely(processNextMqttAiJob())
  return () => { stopped = true; clearInterval(jobsTimer); clearInterval(scheduleTimer) }
}
