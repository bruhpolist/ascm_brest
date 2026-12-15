import { isCloudflareAiConfigured } from '../../config.js'
import { db } from '../../db.js'
import { broadcastRealtime } from '../../realtime.js'
import { runStatisticsAiAnalysis } from './ai-statistics.js'

export const statisticsAiJobsSql = `
  create table if not exists statistics_ai_jobs (
    id bigserial primary key,
    status text not null default 'queued' check (status in ('queued','running','completed','failed')),
    trigger_type text not null check (trigger_type in ('manual','scheduled')),
    scheduled_slot timestamptz unique,
    created_by uuid references users(id) on delete set null,
    analysis_id uuid references statistics_ai_analyses(id) on delete set null,
    attempts integer not null default 0,
    error_message text,
    created_at timestamptz not null default now(),
    started_at timestamptz,
    completed_at timestamptz
  );
  create unique index if not exists statistics_ai_jobs_active_idx
    on statistics_ai_jobs ((true)) where status in ('queued','running');
`

export type AnalysisSchedule = { enabled: boolean; hours: number[] }
export const defaultAnalysisSchedule: AnalysisSchedule = {
  enabled: process.env.ANALYTICS_AI_SCHEDULE_ENABLED !== 'false',
  hours: [0, 3, 6, 9, 12, 15, 18, 21],
}
export async function getAnalysisSchedule(): Promise<AnalysisSchedule> {
  const result = await db.query(`select config->'analysisSchedule' as schedule from analytics_module_settings where id = true`)
  return result.rows[0]?.schedule ?? defaultAnalysisSchedule
}
export function statisticsSchedule(now = new Date(), settings = defaultAnalysisSchedule) {
  // Minsk is UTC+3 year-round. Slots are persisted as UTC instants.
  const localDay = new Date(now.getTime() + 3 * 3600000).toISOString().slice(0, 10)
  const midnight = Date.parse(`${localDay}T00:00:00+03:00`)
  const slots = [-1, 0, 1].flatMap((day) => settings.hours.map((hour) => midnight + day * 86400000 + hour * 3600000)).sort((a, b) => a - b)
  const slot = slots.filter((time) => time <= now.getTime()).at(-1)!
  const next = slots.find((time) => time > now.getTime())!
  return { ...settings, timezone: 'Europe/Minsk', slot: new Date(slot).toISOString(), nextRunAt: new Date(next).toISOString() }
}

export function isAnalysisDue(now: Date, settings: AnalysisSchedule) {
  const schedule = statisticsSchedule(now, settings)
  return schedule.enabled && now.getTime() - Date.parse(schedule.slot) < 60_000
}

const jobColumns = `id::text, status, trigger_type as "triggerType", analysis_id as "analysisId",
  error_message as "errorMessage", created_at as "createdAt", started_at as "startedAt", completed_at as "completedAt"`

export async function getStatisticsAiStatus() {
  const result = await db.query(
    `select ${jobColumns} from statistics_ai_jobs order by statistics_ai_jobs.id desc limit 1`,
  )
  return {
    job: result.rows[0] ?? null,
    configured: isCloudflareAiConfigured(),
    schedule: statisticsSchedule(new Date(), await getAnalysisSchedule()),
  }
}

export async function enqueueStatisticsAi(
  trigger: 'manual' | 'scheduled',
  userId: string | null = null,
) {
  if (!isCloudflareAiConfigured())
    throw new Error('CLOUDFLARE_ACCOUNT_ID (или CLOUDFLARE_APP_ID) и CLOUDFLARE_API_TOKEN не заданы')
  const result = await db.query(
    `
    insert into statistics_ai_jobs (trigger_type, created_by, scheduled_slot)
    values ($1, $2::uuid, $3::timestamptz) on conflict do nothing returning ${jobColumns}
  `,
    [
      trigger,
      userId,
      trigger === 'scheduled' ? statisticsSchedule(new Date(), await getAnalysisSchedule()).slot : null,
    ],
  )
  const active =
    result.rows[0] ??
    (
      await db.query(`select ${jobColumns} from statistics_ai_jobs
    where status in ('queued','running') order by statistics_ai_jobs.id desc limit 1`)
    ).rows[0] ??
    null
  if (result.rows[0])
    broadcastRealtime({ type: 'statistics-ai-analysis:changed' })
  return { job: active }
}

export async function processStatisticsAiJob(run = runStatisticsAiAnalysis) {
  const client = await db.connect()
  let locked = false
  try {
    locked = (
      await client.query('select pg_try_advisory_lock(3112026, 11) as locked')
    ).rows[0].locked
    if (!locked) return
    await client.query(`update statistics_ai_jobs set status = case when attempts < 3 then 'queued' else 'failed' end,
      completed_at = case when attempts >= 3 then now() else null end,
      error_message = 'Предыдущий запуск прерван перезапуском сервера' where status = 'running'`)
    const result =
      await client.query(`update statistics_ai_jobs set status = 'running', started_at = now(),
      attempts = attempts + 1, error_message = null where id = (
        select id from statistics_ai_jobs where status = 'queued' order by id limit 1
      ) returning id::text, trigger_type, created_by`)
    const job = result.rows[0]
    if (!job) return
    broadcastRealtime({ type: 'statistics-ai-analysis:changed' })
    try {
      const analysis = await run(job.trigger_type, job.created_by)
      await client.query(
        `update statistics_ai_jobs set status = 'completed', analysis_id = $2,
        completed_at = now() where id = $1`,
        [job.id, analysis.id],
      )
      broadcastRealtime({ type: 'warnings:changed' })
    } catch (error) {
      await client.query(
        `update statistics_ai_jobs set status = 'failed', error_message = $2,
        completed_at = now() where id = $1`,
        [
          job.id,
          error instanceof Error
            ? error.message
            : 'Не удалось выполнить анализ',
        ],
      )
    }
    broadcastRealtime({ type: 'statistics-ai-analysis:changed' })
  } finally {
    if (locked)
      await client
        .query('select pg_advisory_unlock(3112026, 11)')
        .catch(() => undefined)
    client.release()
  }
}
