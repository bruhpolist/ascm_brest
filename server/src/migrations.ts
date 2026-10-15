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
  {
    id: '0003_mqtt_messages',
    description: 'Raw MQTT telemetry inbox',
    sql: `
      create table if not exists mqtt_messages (
        id bigserial primary key,
        topic text not null,
        raw_payload text not null,
        encoding text not null check (encoding in ('utf8', 'base64')),
        parsed_payload jsonb,
        qos smallint not null check (qos between 0 and 2),
        retained boolean not null,
        received_at timestamptz not null
      );
      create index if not exists mqtt_messages_topic_id_idx on mqtt_messages (topic, id desc);
    `,
  },
  {
    id: '0004_mqtt_history_indexes',
    description: 'MQTT received time and topic history indexes',
    sql: `
      create index if not exists mqtt_messages_received_idx on mqtt_messages (received_at);
      create index if not exists mqtt_messages_topic_received_idx on mqtt_messages (topic, received_at);
    `,
  },
  {
    id: '0005_mqtt_device_states',
    description: 'Incremental latest MQTT device fields and backfill',
    sql: `
      create table if not exists mqtt_device_states (
        topic text primary key,
        payload jsonb not null,
        field_times jsonb not null,
        received_at timestamptz not null,
        retained boolean not null,
        last_message_id bigint not null
      );
      with latest as (
        select distinct on (topic) topic, id, received_at, retained from mqtt_messages
        where topic ~ '(^|/)decoded(/|$)' order by topic, id desc
      ), fields as (
        select distinct on (m.topic, f.key) m.topic, f.key, f.value, m.received_at
        from mqtt_messages m
        cross join lateral jsonb_each(case when jsonb_typeof(m.parsed_payload) = 'object' then m.parsed_payload else '{}'::jsonb end) f
        where m.topic ~ '(^|/)decoded(/|$)' and f.value <> 'null'::jsonb
        order by m.topic, f.key, m.id desc
      )
      insert into mqtt_device_states (topic, payload, field_times, received_at, retained, last_message_id)
      select l.topic,
        coalesce(jsonb_object_agg(f.key, f.value) filter (where f.key is not null), '{}'::jsonb),
        coalesce(jsonb_object_agg(f.key, f.received_at) filter (where f.key is not null), '{}'::jsonb),
        l.received_at, l.retained, l.id
      from latest l left join fields f on f.topic = l.topic
      group by l.topic, l.received_at, l.retained, l.id
      on conflict (topic) do nothing;
    `,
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
