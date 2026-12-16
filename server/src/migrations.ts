import { db } from './db.js'
import { schemaSql, seedSql, rolesSeedSql } from './schema.js'
import { config } from './config.js'
import { statisticsAiPartsSql } from './modules/analytics/analysis-parts.js'
import { statisticsAiJobsSql } from './modules/analytics/ai-jobs.js'
import { alarmCaseSql } from './modules/alarms/case-schema.js'

type Migration = {
  id: string
  description: string
  sql: string
}

const migrations: Migration[] = [
  {
    description: 'Initial database schema',
    id: '0001_initial_schema',
    sql: schemaSql,
  },
  {
    description: 'Initial seed data',
    id: '0002_initial_seed',
    sql: config.seedDemoData ? seedSql : rolesSeedSql,
  },
  {
    id: '0011_statistics_ai_jobs',
    description: 'Durable background statistics AI jobs',
    sql: statisticsAiJobsSql,
  },
  {
    id: '0012_alarm_case_workflow',
    description: 'Alarm response, manual assessment and resolution evidence',
    sql: alarmCaseSql,
  },
  {
    id: '0013_browser_sessions',
    description: 'Identify browser sessions independently of IP address',
    sql: `alter table user_sessions add column if not exists browser_id text;
      create unique index if not exists user_sessions_browser_idx on user_sessions(user_id, browser_id);`,
  },
  {
    id: '0014_transport_analytics_tab',
    description: 'Make the rolling stock demonstration available in existing energy dashboards',
    sql: `update analytics_module_settings
      set config = jsonb_set(config, '{visibleTabs}', (config->'visibleTabs') || '["transport"]'::jsonb), updated_at = now()
      where coalesce(config->>'industry', 'energy') = 'energy'
        and jsonb_typeof(config->'visibleTabs') = 'array'
        and not (config->'visibleTabs' ? 'transport');`,
  },
  {
    id: '0015_demo_hourly_load',
    description: 'Store generated hourly load separately from daily report readings',
    sql: 'alter table daily_reports add column if not exists demo_hourly_load jsonb',
  },
  { id: '0016_statistics_ai_parts', description: 'Persist completed analysis parts for quota-safe resume', sql: statisticsAiPartsSql },
]

export async function runMigrations() {
  const client = await db.connect()
  try {
    await client.query('select pg_advisory_lock(3112026, 1)')
    await client.query(`
    create table if not exists schema_migrations (
      id text primary key,
      description text not null,
      applied_at timestamptz not null default now()
    )
  `)
    for (const migration of migrations) {
      const existing = await client.query(
        'select id from schema_migrations where id = $1 limit 1',
        [migration.id],
      )

      if (existing.rows[0]) {
        continue
      }

      await client.query('begin')

      try {
        await client.query(migration.sql)
        await client.query(
          'insert into schema_migrations (id, description) values ($1, $2)',
          [migration.id, migration.description],
        )
        await client.query('commit')
      } catch (error) {
        await client.query('rollback').catch(() => undefined)
        throw error
      }
    }
  } finally {
    await client
      .query('select pg_advisory_unlock(3112026, 1)')
      .catch(() => undefined)
    client.release()
  }
}
