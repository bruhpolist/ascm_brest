import { mqttAiJobsMigrationSql } from './modules/mqtt/analytics/jobs-schema.js'
import { db } from './db.js'
import { config } from './config.js'
import { schemaSql, seedSql, rolesSeedSql } from './schema.js'
import { mqttCleanupSql } from './modules/mqtt/cleanup.js'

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
  {
    id: '0006_mqtt_lora_payloads',
    description: 'LoRa scalar payloads and per-device identity',
    sql: `
      alter table mqtt_messages add column if not exists device_topic text;
      alter table mqtt_messages add column if not exists telemetry_payload jsonb not null default '{}'::jsonb;
      with source as (
        select id, topic, parsed_payload,
          regexp_match(topic, '(?:^|/)lora/(?:.*/)?([^/]+)/([^/]+)/?$') as path
        from mqtt_messages where topic ~ '(^|/)lora(/|$)'
      )
      update mqtt_messages m set
        device_topic = case
          when s.parsed_payload->>'devEUI' is not null then 'lora/' || (s.parsed_payload->>'devEUI')
          when s.parsed_payload->>'deviceId' is not null then 'lora/' || (s.parsed_payload->>'deviceId')
          when s.path is not null then 'lora/' || s.path[2] else s.topic end,
        telemetry_payload = case
          when jsonb_typeof(s.parsed_payload) = 'object' then s.parsed_payload
          when jsonb_typeof(s.parsed_payload) = 'number' and s.path is not null
            then jsonb_build_object(s.path[1], s.parsed_payload, 'devEUI', s.path[2])
          else '{}'::jsonb end
      from source s where m.id = s.id;
      create index if not exists mqtt_messages_device_id_idx on mqtt_messages (device_topic, id desc);
      create index if not exists mqtt_messages_device_time_idx on mqtt_messages (device_topic, received_at);
      with latest as (
        select distinct on (device_topic) device_topic, id, received_at, retained from mqtt_messages
        where topic ~ '(^|/)lora(/|$)' order by device_topic, id desc
      ), fields as (
        select distinct on (m.device_topic, f.key) m.device_topic, f.key, f.value, m.received_at
        from mqtt_messages m cross join lateral jsonb_each(m.telemetry_payload) f
        where m.topic ~ '(^|/)lora(/|$)' and f.value <> 'null'::jsonb
        order by m.device_topic, f.key, m.id desc
      )
      insert into mqtt_device_states (topic, payload, field_times, received_at, retained, last_message_id)
      select l.device_topic,
        coalesce(jsonb_object_agg(f.key, f.value) filter (where f.key is not null), '{}'::jsonb),
        coalesce(jsonb_object_agg(f.key, f.received_at) filter (where f.key is not null), '{}'::jsonb),
        l.received_at, l.retained, l.id
      from latest l left join fields f on f.device_topic = l.device_topic
      group by l.device_topic, l.received_at, l.retained, l.id
      on conflict (topic) do update set payload = excluded.payload, field_times = excluded.field_times,
        received_at = excluded.received_at, retained = excluded.retained, last_message_id = excluded.last_message_id
      where mqtt_device_states.last_message_id <= excluded.last_message_id;
    `,
  },
  {
    id: '0007_mqtt_remove_empty_and_decoded',
    description: 'Remove empty and legacy decoded MQTT messages and rebuild latest states',
    sql: mqttCleanupSql,
  },
  {
    id: '0008_mqtt_metric_limits',
    description: 'Independent MQTT chart ranges and critical thresholds',
    sql: `create table if not exists mqtt_metric_limits (
      topic text not null, key text not null,
      min double precision, max double precision, critical double precision,
      critical_direction text not null default 'above' check (critical_direction in ('above','below')),
      updated_at timestamptz not null default now(), primary key(topic,key),
      check (min is null or max is null or min < max)
    );
    create table if not exists mqtt_metric_alert_states (
      topic text not null, key text not null, active boolean not null,
      updated_at timestamptz not null default now(), primary key(topic,key),
      foreign key(topic,key) references mqtt_metric_limits(topic,key) on delete cascade
    );`,
  },
  {
    id: '0009_mqtt_ai_analyses',
    description: 'Independent AI analyses based on ordinary MQTT telemetry',
    sql: `create table if not exists mqtt_ai_analyses (
      id bigserial primary key, period text not null, topic text, forecast_minutes integer not null,
      model text not null,result jsonb not null,input_summary jsonb not null,
      created_at timestamptz not null default now(),source_until timestamptz not null,source_last_at timestamptz
    ); create index if not exists mqtt_ai_analyses_scope_idx on mqtt_ai_analyses (period,topic,forecast_minutes,id desc);`,
  },
  {
    id: '0010_mqtt_ai_jobs',
    description: 'Durable MQTT AI queue and three-hour schedule',
    sql: mqttAiJobsMigrationSql,
  },
]

export async function runMigrations() {
  // Transactions and the lock must use one connection, not separate pool clients.
  const connection = await db.connect()
  try {
    await connection.query('select pg_advisory_lock(22102026, 2000)')
    await connection.query(`create table if not exists schema_migrations (
      id text primary key, description text not null, applied_at timestamptz not null default now()
    )`)
    for (const migration of migrations) {
      const existing = await connection.query('select id from schema_migrations where id = $1 limit 1', [migration.id])
      if (existing.rows[0]) continue
      await connection.query('begin')
      try {
        await connection.query(migration.sql)
        await connection.query('insert into schema_migrations (id, description) values ($1, $2)', [migration.id, migration.description])
        await connection.query('commit')
      } catch (error) { await connection.query('rollback').catch(() => undefined); throw error }
    }
  } finally {
    await connection.query('select pg_advisory_unlock(22102026, 2000)').catch(() => undefined)
    connection.release()
  }
}
