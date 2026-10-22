export const mqttAiJobsMigrationSql = `create table if not exists mqtt_ai_schedule (
      id boolean primary key default true check(id), enabled boolean not null default true,
      weather_location jsonb, updated_at timestamptz not null default now()
    ); insert into mqtt_ai_schedule(id) values(true) on conflict do nothing;
    create table if not exists mqtt_ai_jobs (
      id bigserial primary key, status text not null default 'queued' check(status in ('queued','running','completed','failed')),
      trigger_type text not null check(trigger_type in ('manual','scheduled')), scheduled_slot timestamptz unique,
      period text not null check(period in ('hour','day','week')),topic text,forecast_minutes integer not null,
      weather_request jsonb, scope_key text not null,
      attempts integer not null default 0, analysis_id bigint references mqtt_ai_analyses(id), error text,
      created_at timestamptz not null default now(), started_at timestamptz,finished_at timestamptz,lease_until timestamptz
    ); create index if not exists mqtt_ai_jobs_pending_idx on mqtt_ai_jobs (status,created_at);
    create unique index if not exists mqtt_ai_jobs_active_scope_idx on mqtt_ai_jobs(scope_key) where status in ('queued','running');`
