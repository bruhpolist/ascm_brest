export const alarmCaseSql = `
  create table if not exists alarm_case_state (
    alarm_id uuid primary key references alarms(id) on delete cascade,
    owner_id uuid references users(id) on delete set null,
    condition_status text not null default 'unknown' check (condition_status in ('unknown','active','restored','expected','invalid')),
    assessment_note text not null default '',
    assessed_at timestamptz,
    observation_until timestamptz,
    resolution text check (resolution in ('auto_restored','without_repair','inspection_ok','repaired','expected','invalid_signal')),
    resolution_note text not null default '',
    updated_at timestamptz not null default now()
  );
  alter table alarm_timeline add column if not exists details jsonb not null default '{}'::jsonb;
`
