import { db } from './db.js'
import { schemaSql, seedSql } from './schema.js'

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
    sql: seedSql,
  },
]

async function ensureMigrationsTable() {
  await db.query(`
    create table if not exists schema_migrations (
      id text primary key,
      description text not null,
      applied_at timestamptz not null default now()
    )
  `)
}

export async function runMigrations() {
  await ensureMigrationsTable()

  for (const migration of migrations) {
    const existing = await db.query('select id from schema_migrations where id = $1 limit 1', [migration.id])

    if (existing.rows[0]) {
      continue
    }

    await db.query('begin')

    try {
      await db.query(migration.sql)
      await db.query(
        'insert into schema_migrations (id, description) values ($1, $2)',
        [migration.id, migration.description],
      )
      await db.query('commit')
    } catch (error) {
      await db.query('rollback').catch(() => undefined)
      throw error
    }
  }
}
