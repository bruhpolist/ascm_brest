import { config } from '../../config.js'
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

const slotMs = 3 * 60 * 60 * 1000
export function statisticsSchedule(now = new Date()) {
  const slot = Math.floor(now.getTime() / slotMs) * slotMs
  return {
    enabled: process.env.ANALYTICS_AI_SCHEDULE_ENABLED !== 'false',
    timezone: 'Europe/Minsk',
    hours: [0, 3, 6, 9, 12, 15, 18, 21],
    slot: new Date(slot).toISOString(),
    nextRunAt: new Date(slot + slotMs).toISOString(),
  }
}

const jobColumns = `id::text, status, trigger_type as "triggerType", analysis_id as "analysisId",
  error_message as "errorMessage", created_at as "createdAt", started_at as "startedAt", completed_at as "completedAt"`

export async function getStatisticsAiStatus() {
  const result = await db.query(
    `select ${jobColumns} from statistics_ai_jobs order by statistics_ai_jobs.id desc limit 1`,
  )
  return {
    job: result.rows[0] ?? null,
    configured: Boolean(config.openRouterApiKey),
    schedule: statisticsSchedule(),
  }
}

export async function enqueueStatisticsAi(
  trigger: 'manual' | 'scheduled',
  userId: string | null = null,
) {
  if (!config.openRouterApiKey)
    throw new Error('OPENROUTER_API_KEY не задан в env сервера')
  const result = await db.query(
    `
    insert into statistics_ai_jobs (trigger_type, created_by, scheduled_slot)
    values ($1, $2::uuid, $3::timestamptz) on conflict do nothing returning ${jobColumns}
  `,
    [
      trigger,
      userId,
      trigger === 'scheduled' ? statisticsSchedule().slot : null,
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
