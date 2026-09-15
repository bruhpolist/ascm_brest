-- ASCM Brest initial schema migration.
-- Mirrors server/src/schema.ts schemaSql and is safe to run repeatedly.

create extension if not exists pgcrypto;

create table if not exists roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  permissions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null unique,
  role_id uuid references roles(id) on delete set null,
  status text not null default 'active',
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table users add column if not exists password_hash text;
alter table users add column if not exists password_changed_at timestamptz not null default now();
alter table users add column if not exists avatar_url text;

update users
set password_hash = crypt('dispatcher', gen_salt('bf'))
where password_hash is null;

alter table users alter column password_hash set not null;

create table if not exists user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  ip_address text,
  user_agent text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

alter table user_sessions add column if not exists ip_address text;
alter table user_sessions add column if not exists user_agent text;

create index if not exists user_sessions_user_id_idx on user_sessions(user_id);
create index if not exists user_sessions_expires_at_idx on user_sessions(expires_at);

create table if not exists security_settings (
  id boolean primary key default true,
  password_min_length integer not null default 8,
  password_require_uppercase boolean not null default true,
  password_require_digits boolean not null default true,
  password_require_special boolean not null default true,
  allowed_email_domain text not null default '',
  password_expires_days integer not null default 90,
  password_history_count integer not null default 5,
  two_factor_enabled boolean not null default false,
  two_factor_method text not null default 'TOTP',
  session_idle_timeout_minutes integer not null default 30,
  max_parallel_sessions integer not null default 3,
  block_on_session_limit boolean not null default true,
  failed_attempts_limit integer not null default 5,
  lockout_duration_minutes integer not null default 15,
  ip_whitelist_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint security_settings_singleton check (id = true)
);

insert into security_settings (id)
values (true)
on conflict (id) do nothing;

create table if not exists auth_ip_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  ip_address text not null,
  email text,
  reason text not null,
  blocked_until timestamptz not null,
  created_at timestamptz not null default now()
);

alter table auth_ip_blocks add column if not exists user_id uuid references users(id) on delete cascade;

create index if not exists auth_ip_blocks_lookup_idx
on auth_ip_blocks (ip_address, email, blocked_until);

create index if not exists auth_ip_blocks_user_id_idx
on auth_ip_blocks (user_id, blocked_until);

create table if not exists auth_failed_attempts (
  id uuid primary key default gen_random_uuid(),
  ip_address text not null,
  email text not null,
  attempts integer not null default 0,
  last_attempt_at timestamptz not null default now(),
  constraint auth_failed_attempts_target_unique unique (ip_address, email)
);

create table if not exists substations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  voltage_kv numeric(8, 2),
  status text not null default 'online',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists devices (
  id uuid primary key default gen_random_uuid(),
  substation_id uuid references substations(id) on delete cascade,
  inventory_number text not null unique,
  name text not null,
  type text not null,
  status text not null default 'online',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists geo_data (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references devices(id) on delete cascade,
  substation_id uuid references substations(id) on delete cascade,
  latitude numeric(9, 6) not null,
  longitude numeric(9, 6) not null,
  marker_color text not null default 'green',
  created_at timestamptz not null default now(),
  constraint geo_data_target_check check (device_id is not null or substation_id is not null)
);

create unique index if not exists geo_data_target_unique_idx
on geo_data (
  coalesce(device_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(substation_id, '00000000-0000-0000-0000-000000000000'::uuid)
);

create table if not exists logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  message text not null,
  severity text not null default 'info',
  created_at timestamptz not null default now()
);

alter table logs add column if not exists audit_number integer;
alter table logs add column if not exists actor_login text not null default 'admin';
alter table logs add column if not exists object_name text not null default '';
alter table logs add column if not exists ip_address text not null default '192.168.10.111';
alter table logs add column if not exists status text not null default 'success';
alter table logs add column if not exists denial_reason text;
alter table logs add column if not exists denial_reason_code text;
alter table logs add column if not exists details jsonb not null default '{}'::jsonb;
alter table logs add column if not exists scope text not null default 'audit';

update logs
set scope = 'auth'
where entity_type = 'auth';

update logs
set scope = 'audit'
where entity_type <> 'auth'
  and (scope not in ('auth', 'audit') or scope is null);

alter table security_settings add column if not exists allowed_email_domain text not null default '';

create unique index if not exists logs_message_created_at_unique_idx
on logs (message, created_at);

create unique index if not exists logs_audit_number_unique_idx
on logs (audit_number)
where audit_number is not null;

create table if not exists alarms (
  id uuid primary key default gen_random_uuid(),
  external_key text not null unique,
  title text not null,
  severity text not null default 'Авария',
  accent text not null default 'red',
  priority text not null default 'Средняя',
  device_label text,
  device_value text,
  parameter_line text,
  description text not null default '',
  status text not null default 'Активна',
  acknowledgement text,
  occurred_at timestamptz not null default now(),
  confirmed_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table alarms add column if not exists priority text not null default 'Средняя';

update alarms
set status = 'Принята'
where status = 'Подтверждена';

update alarms
set priority = case
  when accent = 'red' then 'Критичная'
  when accent = 'yellow' then 'Высокая'
  else 'Средняя'
end
where priority is null or priority = '';

create table if not exists alarm_timeline (
  id uuid primary key default gen_random_uuid(),
  alarm_id uuid not null references alarms(id) on delete cascade,
  external_key text not null unique,
  action text not null,
  title text not null,
  description text not null default '',
  actor_user_id uuid references users(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists alarms_status_idx on alarms(status);
create index if not exists alarms_priority_idx on alarms(priority);
create index if not exists alarms_occurred_at_idx on alarms(occurred_at desc);
create index if not exists alarm_timeline_alarm_id_idx on alarm_timeline(alarm_id, occurred_at);

create table if not exists repairs (
  id uuid primary key default gen_random_uuid(),
  external_key text not null unique,
  substation text not null,
  equipment text not null,
  repair_type text not null,
  planned_date date not null,
  start_time time not null,
  end_time time not null,
  duration_label text not null,
  priority text not null,
  reason text not null,
  impact text not null,
  status text not null default 'planned',
  executor_name text,
  comments_count integer not null default 0,
  created_by uuid references users(id) on delete set null,
  updated_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint repairs_status_check check (status in ('planned', 'in-progress', 'completed')),
  constraint repairs_priority_check check (priority in ('Критический', 'Высокий', 'Средний', 'Низкий'))
);

create index if not exists repairs_status_idx on repairs(status);
create index if not exists repairs_planned_date_idx on repairs(planned_date);

create table if not exists repair_comments (
  id uuid primary key default gen_random_uuid(),
  repair_id uuid not null references repairs(id) on delete cascade,
  author_user_id uuid references users(id) on delete set null,
  author_name text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists repair_comments_repair_id_idx
on repair_comments(repair_id, created_at);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  alarm_id uuid references alarms(id) on delete cascade,
  repair_id uuid references repairs(id) on delete cascade,
  log_id uuid references logs(id) on delete set null,
  type text not null,
  title text not null,
  message text not null,
  priority text not null default 'Средняя',
  status text not null default 'unread',
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_type_check check (type in (
    'alarm_created',
    'alarm_updated',
    'alarm_priority_changed',
    'repair_assigned',
    'repair_status_changed',
    'repair_comment',
    'audit_device_action',
    'backup_failed',
    'system'
  )),
  constraint notifications_priority_check check (priority in ('Критичная', 'Высокая', 'Средняя', 'Низкая')),
  constraint notifications_status_check check (status in ('unread', 'read', 'archived'))
);

create index if not exists notifications_user_created_at_idx
on notifications(user_id, created_at desc);

create index if not exists notifications_alarm_id_idx
on notifications(alarm_id, created_at desc);

create index if not exists notifications_repair_id_idx
on notifications(repair_id, created_at desc);

create table if not exists user_notification_settings (
  user_id uuid primary key references users(id) on delete cascade,
  enabled boolean not null default true,
  alarm_priorities text[] not null default array['Критичная', 'Высокая']::text[],
  notify_new_alarms boolean not null default true,
  notify_alarm_updates boolean not null default true,
  notify_assigned_repairs boolean not null default true,
  notify_repair_comments boolean not null default true,
  notify_repair_status_changes boolean not null default true,
  notify_audit_device_actions boolean not null default false,
  quiet_hours_enabled boolean not null default false,
  quiet_hours_start time not null default '22:00',
  quiet_hours_end time not null default '07:00',
  channel_in_app boolean not null default true,
  subscribed_alarm_ids uuid[] not null default '{}'::uuid[],
  subscribed_device_ids uuid[] not null default '{}'::uuid[],
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint user_notification_settings_alarm_priorities_check check (
    alarm_priorities <@ array['Критичная', 'Высокая', 'Средняя', 'Низкая']::text[]
  )
);

create table if not exists user_workspace_settings (
  user_id uuid primary key references users(id) on delete cascade,
  shift_start time not null default '08:00',
  shift_end time not null default '20:00',
  work_days smallint[] not null default array[1, 2, 3, 4, 5]::smallint[],
  shift_event_priorities text[] not null default array['Критичная', 'Высокая']::text[],
  shift_only_my_repairs boolean not null default false,
  shift_only_my_alarms boolean not null default false,
  repairs_show_mine_first boolean not null default true,
  repairs_auto_filter_in_progress boolean not null default false,
  repairs_hide_completed_older_than_days integer not null default 30,
  repairs_comment_template text not null default '',
  repairs_start_notifications_enabled boolean not null default false,
  repairs_notify_before_minutes integer not null default 10,
  repairs_notification_scope text not null default 'mine',
  alarms_default_sort text not null default 'criticality',
  alarms_auto_refresh boolean not null default true,
  alarms_critical_sound boolean not null default true,
  alarms_close_confirmation text not null default 'critical',
  alarms_expand_timeline boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint user_workspace_settings_work_days_check check (
    work_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
  ),
  constraint user_workspace_settings_shift_event_priorities_check check (
    shift_event_priorities <@ array['Критичная', 'Высокая', 'Средняя', 'Низкая']::text[]
  ),
  constraint user_workspace_settings_repairs_hide_days_check check (
    repairs_hide_completed_older_than_days between 0 and 365
  ),
  constraint user_workspace_settings_repairs_notify_before_check check (
    repairs_notify_before_minutes in (10, 20, 30)
  ),
  constraint user_workspace_settings_repairs_notification_scope_check check (
    repairs_notification_scope in ('all', 'mine')
  ),
  constraint user_workspace_settings_alarms_default_sort_check check (
    alarms_default_sort in ('criticality', 'time', 'status')
  ),
  constraint user_workspace_settings_alarms_close_confirmation_check check (
    alarms_close_confirmation in ('always', 'critical')
  )
);

alter table user_workspace_settings
add column if not exists repairs_start_notifications_enabled boolean not null default false;

alter table user_workspace_settings
add column if not exists repairs_notify_before_minutes integer not null default 10;

alter table user_workspace_settings
add column if not exists repairs_notification_scope text not null default 'mine';

create table if not exists warnings (
  id uuid primary key default gen_random_uuid(),
  external_key text not null unique,
  severity text not null,
  title text not null,
  event_time text not null,
  description text not null,
  equipment text not null,
  location text not null,
  actions jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint warnings_severity_check check (severity in ('critical', 'warning', 'info'))
);

create index if not exists warnings_active_idx on warnings(active);
create index if not exists warnings_updated_at_idx on warnings(updated_at desc);

create table if not exists configuration_data_sections (
  id text primary key,
  title text not null,
  description text not null default '',
  payload jsonb not null default '{}'::jsonb,
  completion_status text not null default 'draft',
  sort_order integer not null default 0,
  updated_by uuid references users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint configuration_data_sections_status_check check (completion_status in ('draft', 'in-progress', 'ready'))
);

create index if not exists configuration_data_sections_sort_idx
on configuration_data_sections(sort_order);

create table if not exists daily_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null unique,
  completion_status text not null default 'draft',
  source text not null default 'manual',
  created_by uuid references users(id) on delete set null,
  updated_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_reports_completion_status_check check (completion_status in ('draft', 'in-progress', 'ready'))
);

create table if not exists daily_report_rows (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references daily_reports(id) on delete cascade,
  device_id uuid references devices(id) on delete set null,
  inventory_number text not null,
  device_name text not null,
  device_type text not null,
  device_status text not null default 'online',
  substation_code text not null,
  substation_name text not null,
  temperature numeric(10, 2),
  voltage numeric(10, 2),
  current_value numeric(10, 2),
  power numeric(10, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_report_rows_report_device_unique unique (report_id, inventory_number)
);

create index if not exists daily_report_rows_device_idx
on daily_report_rows(device_id);

create index if not exists daily_report_rows_substation_idx
on daily_report_rows(substation_code);

create table if not exists statistics_ai_analyses (
  id uuid primary key default gen_random_uuid(),
  period_start date not null,
  period_end date not null,
  status text not null default 'running',
  model text not null,
  trigger_type text not null default 'manual',
  request_payload jsonb not null default '{}'::jsonb,
  response_payload jsonb,
  error_message text,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint statistics_ai_analyses_status_check check (status in ('running', 'completed', 'failed')),
  constraint statistics_ai_analyses_trigger_check check (trigger_type in ('manual', 'scheduled'))
);

create index if not exists statistics_ai_analyses_period_idx
on statistics_ai_analyses(period_end desc, created_at desc);

create table if not exists statistics_ai_snapshots (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null unique references statistics_ai_analyses(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  summary jsonb not null default '{}'::jsonb,
  warnings jsonb not null default '{"upsert":[],"resolve":[]}'::jsonb,
  risks jsonb not null default '{"metrics":[],"equipment":[],"recommendations":[]}'::jsonb,
  repairs jsonb not null default '{"recommendations":[],"proposedRepairs":[]}'::jsonb,
  load_forecast jsonb not null default '{}'::jsonb,
  telemetry jsonb not null default '{}'::jsonb,
  data_quality jsonb not null default '[]'::jsonb,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists statistics_ai_snapshots_period_idx
on statistics_ai_snapshots(period_end desc, created_at desc);

create table if not exists analytics_module_settings (
  id boolean primary key default true,
  config jsonb not null default '{
    "enabled": true,
    "industry": "energy",
    "visibleTabs": ["overview", "load-forecast", "risks", "telemetry", "repairs", "weather", "warnings"],
    "pages": [
      {
        "id": "energy-dispatch",
        "title": "Диспетчерский обзор",
        "tabId": "overview",
        "widgetIds": ["summary", "load-forecast", "substation-load", "feeder-status", "warnings"]
      },
      {
        "id": "energy-reliability",
        "title": "Надежность и риски",
        "tabId": "risks",
        "widgetIds": ["risk-matrix", "incident-history", "repairs"]
      },
      {
        "id": "energy-telemetry",
        "title": "Телеметрия и метео",
        "tabId": "telemetry",
        "widgetIds": ["telemetry", "weather"]
      }
    ]
  }'::jsonb,
  updated_at timestamptz not null default now(),
  constraint analytics_module_settings_singleton check (id = true)
);

insert into analytics_module_settings (id)
values (true)
on conflict (id) do nothing;
