import { createHash } from 'node:crypto'
import { db } from '../../db.js'

export const statisticsAiPartsSql = `
create table if not exists statistics_ai_parts (
  cache_key text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);
create index if not exists statistics_ai_parts_expiry_idx on statistics_ai_parts(expires_at);
`
export type AnalysisPartStore<T> = { load: (key: string) => Promise<T | null>; save: (key: string, value: T) => Promise<void> }

// Object-key ordering and generation timestamps must not invalidate an otherwise identical part.
export function analysisPartKey(value: unknown): string {
  function canonical(item: unknown): unknown {
    if (item instanceof Date) return item.toISOString()
    if (Array.isArray(item)) return item.map(canonical)
    if (item && typeof item === 'object') return Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'generatedAt').sort(([a], [b]) => a.localeCompare(b)).map(([key, child]) => [key, canonical(child)]))
    return item
  }
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex')
}
export function postgresAnalysisPartStore<T>(): AnalysisPartStore<T> {
  return {
    async load(key) {
      const result = await db.query('select payload from statistics_ai_parts where cache_key = $1 and expires_at > now()', [key])
      return (result.rows[0]?.payload ?? null) as T | null
    },
    async save(key, value) {
      await db.query(`insert into statistics_ai_parts(cache_key,payload) values ($1,$2::jsonb)
        on conflict(cache_key) do update set payload=excluded.payload, created_at=now(), expires_at=now()+interval '7 days'`, [key, JSON.stringify(value)])
      await db.query('delete from statistics_ai_parts where expires_at <= now()')
    },
  }
}
