import { db } from './db.js'

export const schemaSql = `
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
alter table user_sessions add column if not exists browser_id text;
create unique index if not exists user_sessions_browser_idx on user_sessions(user_id, browser_id);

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
  allowed_ip_addresses text[] not null default '{}'::text[],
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
alter table security_settings add column if not exists allowed_ip_addresses text[] not null default '{}'::text[];

create unique index if not exists logs_message_created_at_unique_idx
on logs (message, created_at);

create unique index if not exists logs_audit_number_unique_idx
on logs (audit_number)
where audit_number is not null;

create table if not exists alarms (
  id uuid primary key default gen_random_uuid(),
  external_key text not null unique,
  device_id uuid references devices(id) on delete set null,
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
alter table alarms add column if not exists device_id uuid references devices(id) on delete set null;
alter table alarms add column if not exists service_request_id uuid;
alter table alarms add column if not exists repair_id uuid;
alter table alarms add column if not exists process_status text not null default 'new';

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
  alarm_id uuid references alarms(id) on delete set null,
  service_request_id uuid,
  device_id uuid references devices(id) on delete set null,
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
alter table repairs add column if not exists alarm_id uuid references alarms(id) on delete set null;
alter table repairs add column if not exists service_request_id uuid;
alter table repairs add column if not exists device_id uuid references devices(id) on delete set null;

create table if not exists service_requests (
  id uuid primary key default gen_random_uuid(),
  external_key text not null unique,
  number text not null unique,
  alarm_id uuid references alarms(id) on delete set null,
  repair_id uuid references repairs(id) on delete set null,
  device_id uuid references devices(id) on delete set null,
  title text not null,
  subscriber text not null default '',
  account text not null default '',
  address text not null default '',
  phone text not null default '',
  resource text not null default 'equipment',
  status text not null default 'new',
  priority text not null default 'normal',
  due_label text not null default 'Сегодня',
  executor text not null default 'Не назначен',
  pause_reason text,
  materials jsonb not null default '[]'::jsonb,
  documents jsonb not null default '[]'::jsonb,
  checklist jsonb not null default '[]'::jsonb,
  act jsonb not null default '{"controlResult":"pending"}'::jsonb,
  history jsonb not null default '[]'::jsonb,
  position_lat numeric(9, 6),
  position_lng numeric(9, 6),
  created_by uuid references users(id) on delete set null,
  updated_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_requests_status_check check (status in ('new', 'accepted', 'in_progress', 'paused', 'completed', 'cancelled')),
  constraint service_requests_priority_check check (priority in ('critical', 'urgent', 'normal'))
);

create index if not exists service_requests_alarm_id_idx on service_requests(alarm_id);
create index if not exists service_requests_device_id_idx on service_requests(device_id);
create index if not exists service_requests_status_idx on service_requests(status);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'repairs_service_request_fk') then
    alter table repairs
    add constraint repairs_service_request_fk
    foreign key (service_request_id) references service_requests(id) on delete set null
    not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'alarms_service_request_fk') then
    alter table alarms
    add constraint alarms_service_request_fk
    foreign key (service_request_id) references service_requests(id) on delete set null
    not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'alarms_repair_fk') then
    alter table alarms
    add constraint alarms_repair_fk
    foreign key (repair_id) references repairs(id) on delete set null
    not valid;
  end if;
end $$;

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

alter table daily_reports add column if not exists demo_hourly_load jsonb;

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
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_report_rows_report_device_unique unique (report_id, inventory_number)
);

alter table daily_report_rows
add column if not exists metrics jsonb not null default '{}'::jsonb;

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

`

export const rolesSeedSql = `
insert into roles (name, description, permissions)
values
  ('Администратор', 'Полный доступ ко всем функциям системы', '{"all": true}'::jsonb),
  ('Диспетчер', 'Мониторинг и управление аварийными ситуациями', '{"Пользователи":["view"],"Устройства":["view","manage"],"Аварии":["view","approve","close"],"Конфигурации":["view"],"Логирование":["view"],"Интеграции":[],"Безопасность":[]}'::jsonb),
  ('Инженер', 'Настройка и обслуживание устройств', '{"Пользователи":["view"],"Устройства":["view","create","edit","manage","apply"],"Аварии":["view","close"],"Конфигурации":["view","edit","apply"],"Логирование":["view","export"],"Интеграции":["view"],"Безопасность":[]}'::jsonb),
  ('Наблюдатель', 'Только просмотр состояния системы', '{"Пользователи":[],"Устройства":["view"],"Аварии":["view"],"Конфигурации":[],"Логирование":["view"],"Интеграции":[],"Безопасность":[]}'::jsonb),
  ('Не определено', 'Ограниченный доступ до назначения роли администратором', '{"Пользователи":[],"Устройства":[],"Аварии":[],"Конфигурации":[],"Логирование":[],"Интеграции":[],"Безопасность":[]}'::jsonb)
on conflict (name) do update
set description = excluded.description,
    permissions = excluded.permissions,
    updated_at = now();

`

export const seedSql = `${rolesSeedSql}

with role_refs as (
  select id, name from roles
)
insert into users (full_name, email, role_id, status, last_login_at, password_hash)
values
  ('Иванов Алексей Петрович', 'ivanov@scada.ru', (select id from role_refs where name = 'Диспетчер'), 'active', '2026-02-27 08:00:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Петрова Мария Сергеевна', 'petrova@scada.ru', (select id from role_refs where name = 'Администратор'), 'active', '2026-02-26 18:32:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Леонов Кирилл Степанович', 'leonov@scada.ru', (select id from role_refs where name = 'Диспетчер'), 'active', '2026-02-27 07:15:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Смирнова Ольга Николаевна', 'smirnova@scada.ru', (select id from role_refs where name = 'Наблюдатель'), 'inactive', '2026-02-25 12:10:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Козлов Дмитрий Иванович', 'kozlov@scada.ru', (select id from role_refs where name = 'Инженер'), 'active', '2026-02-24 09:44:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Морозов Виктор Александрович', 'morozov@scada.ru', (select id from role_refs where name = 'Инженер'), 'blocked', '2026-02-19 11:30:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Петров Петр Петрович', 'petrov.engineer@scada.ru', (select id from role_refs where name = 'Инженер'), 'active', '2026-07-21 09:20:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Иванов Иван Иванович', 'ivanov.engineer@scada.ru', (select id from role_refs where name = 'Инженер'), 'active', '2026-07-21 10:05:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Орлова Наталья Сергеевна', 'orlova@scada.ru', (select id from role_refs where name = 'Не определено'), 'active', null, crypt('dispatcher', gen_salt('bf'))),
  ('Савицкий Павел Андреевич', 'savitsky@scada.ru', (select id from role_refs where name = 'Администратор'), 'active', '2026-02-27 10:15:00+03', crypt('dispatcher', gen_salt('bf'))),
  ('Громова Елена Викторовна', 'gromova@scada.ru', (select id from role_refs where name = 'Наблюдатель'), 'inactive', '2026-02-21 13:05:00+03', crypt('dispatcher', gen_salt('bf')))
on conflict (email) do update
set full_name = excluded.full_name,
    role_id = excluded.role_id,
    status = excluded.status,
    last_login_at = excluded.last_login_at,
    password_hash = coalesce(users.password_hash, excluded.password_hash),
    updated_at = now();

insert into user_notification_settings (user_id)
select id from users
on conflict (user_id) do nothing;

insert into user_workspace_settings (user_id)
select id from users
on conflict (user_id) do nothing;

insert into warnings (external_key, severity, title, event_time, description, equipment, location, actions, active, resolved_at)
values
  ('feeder-av-4-temperature', 'critical', 'Критическая температура на фидере ЛВ 4', '14:28', 'Температура достигла 72°C (норма до 60°C). Рекомендуется снизить нагрузку или провести проверку оборудования.', 'ЛВ 4', 'ТП №2', '["Снизить нагрузку", "Запланировать ремонт"]'::jsonb, true, null),
  ('tp-5-overload-forecast', 'warning', 'Прогноз перегрузки на ТП №5', '14:15', 'Ожидается перегрузка на 8% в период с 18:00 до 21:00 из-за высокой температуры воздуха (+28°C).', 'ТП №5', 'ТП №5', '["Перераспределить нагрузку", "Просмотреть прогноз"]'::jsonb, true, null),
  ('tsn-2-temperature', 'warning', 'Повышенная температура трансформатора А 2', '13:45', 'Температура обмотки 68°C, масла 78°C. Нагрузка 95% от номинальной. Рекомендуется мониторинг.', 'А 2', 'ТП №3', '["Мониторить", "Снизить нагрузку"]'::jsonb, true, null),
  ('tp-7-maintenance', 'info', 'Плановое обслуживание ТП №7', '12:00', 'Запланировано плановое обслуживание на 20.06.2024 с 09:00 до 15:00. Нагрузка будет перераспределена.', 'ТП №7', 'ТП №7', '["Просмотреть план"]'::jsonb, true, null),
  ('repair-completed-tp-1', 'info', 'Плановый ремонт завершён', '11:35', 'Завершён плановый ремонт трансформатора А 3. Оборудование введено в эксплуатацию.', 'А 3', 'ТП №1', '[]'::jsonb, false, now() - interval '1 hour'),
  ('load-normalized-av-2', 'warning', 'Нагрузка фидера ЛВ 2 нормализована', '10:20', 'После перераспределения нагрузка снизилась до 72% от номинальной.', 'ЛВ 2', 'ТП №2', '[]'::jsonb, false, now() - interval '3 hours')
on conflict (external_key) do nothing;

delete from substations
where code not like 'ТП №%';

delete from devices
where substation_id is null
   or not exists (
     select 1
     from substations
     where substations.id = devices.substation_id
       and substations.code like 'ТП №%'
   );

insert into substations (code, name, voltage_kv, status)
values
  ('ТП №1', 'Тяговая подстанция №1', 10.1, 'online'),
  ('ТП №2', 'Тяговая подстанция №2', 10.2, 'online'),
  ('ТП №3', 'Тяговая подстанция №3', 10.0, 'unstable'),
  ('ТП №4', 'Тяговая подстанция №4', 10.3, 'online'),
  ('ТП №5', 'Тяговая подстанция №5', 10.1, 'online'),
  ('ТП №6', 'Тяговая подстанция №6', 10.4, 'unstable'),
  ('ТП №7', 'Тяговая подстанция №7', 9.8, 'online'),
  ('ТП №8', 'Тяговая подстанция №8', 9.4, 'alarm')
on conflict (code) do update
set name = excluded.name,
    voltage_kv = excluded.voltage_kv,
    status = excluded.status,
    updated_at = now();

with sub_refs as (
  select id, code, regexp_replace(code, '\\D', '', 'g')::int as number
  from substations
  where code like 'ТП №%'
),
device_catalog as (
  select * from (
    values
      ('MV', 'МВ 1', 'Масляный выключатель'),
      ('MV', 'МВ 2', 'Масляный выключатель'),
      ('MV', 'МВ 3', 'Масляный выключатель'),
      ('MVKV', 'МВ КВ 1', 'Масляный выключатель катодного выпрямителя'),
      ('MVKV', 'МВ КВ 2', 'Масляный выключатель катодного выпрямителя'),
      ('MVKV', 'МВ КВ 3', 'Масляный выключатель катодного выпрямителя'),
      ('LV', 'ЛВ 1', 'Линейный выключатель'),
      ('LV', 'ЛВ 2', 'Линейный выключатель'),
      ('LV', 'ЛВ 3', 'Линейный выключатель'),
      ('LV', 'ЛВ 4', 'Линейный выключатель'),
      ('LV', 'ЛВ 5', 'Линейный выключатель'),
      ('LV', 'ЛВ 6', 'Линейный выключатель'),
      ('LV', 'ЛВ 7', 'Линейный выключатель'),
      ('LV', 'ЛВ 8', 'Линейный выключатель'),
      ('ZV', 'ЗВ', 'Запасной выключатель'),
      ('PZSH', 'ПЗШ', 'Переключатель запасной шины'),
      ('A', 'А 1', 'Трансформатор'),
      ('A', 'А 2', 'Трансформатор'),
      ('A', 'А 3', 'Трансформатор')
  ) as catalog(prefix, name, type)
)
insert into devices (substation_id, inventory_number, name, type, status)
select
  sub_refs.id,
  'TP' || lpad(sub_refs.number::text, 2, '0') || '-' || device_catalog.prefix || '-' || coalesce(nullif(regexp_replace(device_catalog.name, '\\D', '', 'g'), ''), '0'),
  device_catalog.name,
  device_catalog.type,
  case
    when sub_refs.number = 8 and device_catalog.name in ('МВ 1', 'ЛВ 4') then 'alarm'
    when sub_refs.number in (3, 6) and device_catalog.name in ('МВ 2', 'ПЗШ') then 'offline'
    else 'online'
  end
from sub_refs
cross join device_catalog
on conflict (inventory_number) do update
set name = excluded.name,
    type = excluded.type,
    status = excluded.status,
    substation_id = excluded.substation_id,
    updated_at = now();

with sub_refs as (
  select id, code, regexp_replace(code, '\\D', '', 'g')::int as number from substations where code like 'ТП №%'
),
device_refs as (
  select d.id, s.code from devices d join substations s on s.id = d.substation_id
)
insert into geo_data (device_id, substation_id, latitude, longitude, marker_color)
select
  (select id from device_refs where code = sub_refs.code limit 1),
  sub_refs.id,
  53.82 + sub_refs.number * 0.018,
  27.36 + sub_refs.number * 0.041,
  case
    when sub_refs.number = 8 then 'red'
    when sub_refs.number in (3, 6) then 'yellow'
    else 'green'
  end
from sub_refs
on conflict do nothing;

with report_days as (
  select (current_date - day_offset)::date as report_date, day_offset
  from generate_series(1, 7) as day_offset
),
inserted_reports as (
  insert into daily_reports (report_date, completion_status, source)
  select report_date, 'ready', 'seed'
  from report_days
  on conflict (report_date) do update
  set completion_status = excluded.completion_status,
      source = daily_reports.source,
      updated_at = now()
  returning id, report_date
),
device_refs as (
  select
    d.id,
    d.inventory_number,
    d.name,
    d.type,
    d.status,
    s.code as substation_code,
    s.name as substation_name,
    regexp_replace(s.code, '\\D', '', 'g')::int as substation_number,
    coalesce(nullif(regexp_replace(d.name, '\\D', '', 'g'), ''), '1')::int as device_number
  from devices d
  join substations s on s.id = d.substation_id
  where s.code like 'ТП №%'
)
insert into daily_report_rows (
  report_id,
  device_id,
  inventory_number,
  device_name,
  device_type,
  device_status,
  substation_code,
  substation_name,
  temperature,
  voltage,
  current_value,
  power
)
select
  inserted_reports.id,
  device_refs.id,
  device_refs.inventory_number,
  device_refs.name,
  device_refs.type,
  device_refs.status,
  device_refs.substation_code,
  device_refs.substation_name,
  round((34 + device_refs.substation_number * 1.7 + device_refs.device_number * 1.2 + extract(day from inserted_reports.report_date)::int % 7)::numeric, 2),
  round((215 + device_refs.substation_number * 0.8 - device_refs.device_number * 0.3)::numeric, 2),
  round((120 + device_refs.substation_number * 9 + device_refs.device_number * 7 + extract(day from inserted_reports.report_date)::int % 11)::numeric, 2),
  round((1.1 + device_refs.substation_number * 0.18 + device_refs.device_number * 0.08)::numeric, 2)
from inserted_reports
cross join device_refs
on conflict (report_id, inventory_number) do update
set device_id = excluded.device_id,
    device_name = excluded.device_name,
    device_type = excluded.device_type,
    device_status = excluded.device_status,
    substation_code = excluded.substation_code,
    substation_name = excluded.substation_name,
    temperature = excluded.temperature,
    voltage = excluded.voltage,
    current_value = excluded.current_value,
    power = excluded.power,
    updated_at = now();

insert into alarms (
  external_key,
  title,
  severity,
  accent,
  priority,
  device_label,
  device_value,
  parameter_line,
  description,
  status,
  acknowledgement,
  occurred_at,
  confirmed_at,
  closed_at
)
values
  (
    'alarm-confirmed',
    'Таймаут соединения с устройством',
    'Авария',
    'yellow',
    'Высокая',
    'Устройство:',
    'ТП №7',
    'Параметр: Связь с устройством',
    'Устройство не отвечает в течение 30 секунд.',
    'Принята',
    null,
    now() - interval '3 hours 5 minutes',
    now() - interval '2 hours 55 minutes',
    null
  ),
  (
    'new-critical-alarm',
    'Низкое давление масла в трансформаторе',
    'Авария',
    'red',
    'Критичная',
    'Устройство:',
    'ТП №8',
    'Параметр: Давление масла 0.15 МПа (порог: 0.2 МПа)',
    'Давление 0.15 МПа, порог: 0.2 МПа. Риск выхода трансформатора из строя.',
    'Активна',
    'Не подтверждена',
    now() - interval '2 hours 5 minutes',
    null,
    null
  ),
  (
    'device-temp',
    'Превышение температуры трансформатора',
    'Авария',
    'red',
    'Критичная',
    'Устройство:',
    'ТП №5',
    'Параметр: Температура трансформатора 90°C (порог: 87°C)',
    'Температура 90°C, допустимый порог: 87°C.',
    'Активна',
    'Не подтверждена',
    now() - interval '6 hours 15 minutes',
    null,
    null
  ),
  (
    'voltage-cleared',
    'Перегрузка распределительной шины',
    'Авария',
    'blue',
    'Средняя',
    'Устройство:',
    'ТП №3',
    'Параметр: Нагрузка распределительной шины',
    'Нагрузка достигла 91% от номинальной мощности.',
    'Принята',
    null,
    now() - interval '1 hour 50 minutes',
    now() - interval '1 hour 40 minutes',
    null
  ),
  (
    'voltage-spike',
    'Нестабильное напряжение питания',
    'Авария',
    'yellow',
    'Высокая',
    'Устройство:',
    'ТП №6',
    'Параметр: Напряжение питания 9.8 кВ (норма: 10.0–10.5 кВ)',
    'Напряжение 9.8 кВ при норме 10.0–10.5 кВ. Отклонение -2%.',
    'Активна',
    'Не подтверждена',
    now() - interval '5 hours 35 minutes',
    null,
    null
  )
on conflict (external_key) do update
set title = excluded.title,
    severity = excluded.severity,
    accent = excluded.accent,
    priority = excluded.priority,
    device_label = excluded.device_label,
    device_value = excluded.device_value,
    parameter_line = excluded.parameter_line,
    description = excluded.description,
    status = excluded.status,
    acknowledgement = excluded.acknowledgement,
    occurred_at = excluded.occurred_at,
    confirmed_at = excluded.confirmed_at,
    closed_at = excluded.closed_at,
    updated_at = now();

delete from alarm_timeline
where alarm_id in (
  select id
  from alarms
  where external_key in (
    'alarm-confirmed',
    'new-critical-alarm',
    'device-temp',
    'voltage-cleared',
    'voltage-spike'
  )
);

with alarm_refs as (
  select id, external_key from alarms
),
user_refs as (
  select u.id, u.full_name, coalesce(r.name, 'Пользователь') as role_name
  from users u
  left join roles r on r.id = u.role_id
)
insert into alarm_timeline (
  alarm_id,
  external_key,
  action,
  title,
  description,
  actor_user_id,
  actor_name,
  actor_role,
  occurred_at
)
values
  (
    (select id from alarm_refs where external_key = 'alarm-confirmed'),
    'alarm-confirmed-created',
    'created',
    'Авария создана',
    'Зафиксирован таймаут соединения с устройством ТП №7.',
    null,
    'АСЦМ',
    'Система мониторинга',
    now() - interval '3 hours 5 minutes'
  ),
  (
    (select id from alarm_refs where external_key = 'alarm-confirmed'),
    'alarm-confirmed-confirmed',
    'confirmed',
    'Подтверждена диспетчером',
    'Диспетчер принял аварию в работу.',
    (select id from user_refs where full_name = 'Иванов Алексей Петрович'),
    'Иванов А.П.',
    'Диспетчер',
    now() - interval '2 hours 55 minutes'
  ),
  (
    (select id from alarm_refs where external_key = 'alarm-confirmed'),
    'alarm-confirmed-assigned',
    'assigned',
    'Взята в работу',
    'Авария передана в обработку ответственной смене.',
    (select id from user_refs where full_name = 'Иванов Алексей Петрович'),
    'Иванов А.П.',
    'Диспетчер',
    now() - interval '2 hours 54 minutes'
  ),
  (
    (select id from alarm_refs where external_key = 'new-critical-alarm'),
    'new-critical-alarm-created',
    'created',
    'Авария создана',
    'Давление масла в трансформаторе снизилось до 0.15 МПа.',
    null,
    'АСЦМ',
    'Система мониторинга',
    now() - interval '2 hours 5 minutes'
  ),
  (
    (select id from alarm_refs where external_key = 'device-temp'),
    'device-temp-created',
    'created',
    'Авария создана',
    'Температура трансформатора достигла 90°C при допустимом пороге 87°C.',
    null,
    'АСЦМ',
    'Система мониторинга',
    now() - interval '6 hours 15 minutes'
  ),
  (
    (select id from alarm_refs where external_key = 'voltage-cleared'),
    'voltage-cleared-created',
    'created',
    'Авария создана',
    'Нагрузка распределительной шины достигла 91% от номинальной мощности.',
    null,
    'АСЦМ',
    'Система мониторинга',
    now() - interval '1 hour 50 minutes'
  ),
  (
    (select id from alarm_refs where external_key = 'voltage-cleared'),
    'voltage-cleared-confirmed',
    'confirmed',
    'Подтверждена диспетчером',
    'Диспетчер принял аварию в работу.',
    (select id from user_refs where full_name = 'Козлов Дмитрий Иванович'),
    'Козлов Д.И.',
    'Диспетчер',
    now() - interval '1 hour 40 minutes'
  ),
  (
    (select id from alarm_refs where external_key = 'voltage-spike'),
    'voltage-spike-created',
    'created',
    'Авария создана',
    'Напряжение питания снизилось до 9.8 кВ при норме 10.0–10.5 кВ.',
    null,
    'АСЦМ',
    'Система мониторинга',
    now() - interval '5 hours 35 minutes'
  )
on conflict (external_key) do update
set alarm_id = excluded.alarm_id,
    action = excluded.action,
    title = excluded.title,
    description = excluded.description,
    actor_user_id = excluded.actor_user_id,
    actor_name = excluded.actor_name,
    actor_role = excluded.actor_role,
    occurred_at = excluded.occurred_at;

insert into repairs (
  external_key,
  substation,
  equipment,
  repair_type,
  planned_date,
  start_time,
  end_time,
  duration_label,
  priority,
  reason,
  impact,
  status,
  executor_name,
  comments_count
)
values
  (
    'repair-av-4',
    'ТП №2',
    'ЛВ 4',
    'Текущий',
    '2026-07-22',
    '02:00',
    '06:00',
    '4 часа',
    'Критический',
    'Критическая температура 72°C',
    'Перераспределение на ЛВ 2, ЛВ 3',
    'planned',
    null,
    0
  ),
  (
    'repair-tsn-2',
    'ТП №1',
    'А 2',
    'Средний',
    '2026-07-23',
    '01:00',
    '07:00',
    '6 часов',
    'Высокий',
    'Повышенный износ, риск отказа 23%',
    'Работа от резервного А 1',
    'planned',
    null,
    0
  ),
  (
    'repair-vl-110-5',
    'ТП №5',
    'ЛВ 5',
    'Текущий',
    '2026-07-24',
    '01:00',
    '07:00',
    '6 часов',
    'Средний',
    'Плановое обслуживание опор',
    'Снижение пропускной способности на 30%',
    'planned',
    null,
    0
  ),
  (
    'repair-vr-3',
    'ТП №1',
    'МВ 3',
    'Осмотр',
    '2026-07-25',
    '00:00',
    '08:00',
    '8 часов',
    'Средний',
    'Плановое техобслуживание',
    'Работа от МВ 1, МВ 2',
    'planned',
    null,
    0
  ),
  (
    'repair-current-tsn-1',
    'ТП №1',
    'А 1',
    'Текущий',
    '2026-07-22',
    '09:00',
    '18:00',
    '5 дней',
    'Средний',
    'Замена масла, проверка обмоток, калибровка датчиков',
    'Работа по резервной схеме',
    'in-progress',
    'Петров Петр Петрович',
    3
  ),
  (
    'repair-tsn-1-completed',
    'ТП №1',
    'А 1',
    'Осмотр',
    '2026-07-23',
    '09:00',
    '18:00',
    '5 дней',
    'Низкий',
    'Замена масла, проверка обмоток, калибровка датчиков',
    'Работа по резервной схеме',
    'completed',
    'Петров Петр Петрович',
    0
  ),
  (
    'repair-av-7-completed',
    'ТП №3',
    'ЛВ 7',
    'Устранение перегрузки',
    '2026-07-24',
    '02:00',
    '04:00',
    '2 часа',
    'Низкий',
    'Перераспределение нагрузки, проверка контактов',
    'Нагрузка вернулась к штатному уровню',
    'completed',
    'Иванов Иван Иванович',
    0
  )
on conflict (external_key) do update
set substation = excluded.substation,
    equipment = excluded.equipment,
    repair_type = excluded.repair_type,
    planned_date = excluded.planned_date,
    start_time = excluded.start_time,
    end_time = excluded.end_time,
    duration_label = excluded.duration_label,
    priority = excluded.priority,
    reason = excluded.reason,
    impact = excluded.impact,
    status = excluded.status,
    executor_name = excluded.executor_name,
    comments_count = excluded.comments_count,
    updated_at = now();

insert into logs (audit_number, actor_login, entity_type, action, message, object_name, ip_address, status, severity, scope, created_at)
values
  (1397, 'admin', 'device', 'Включение', 'Включение: ТП №4 г. Брест (адрес 2036)', 'ТП №4 г. Брест (адрес 2036)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-16 14:56:00+03'),
  (1396, 'admin', 'device', 'Отключение', 'Отключение: ТП №4 г. Брест (адрес 2035)', 'ТП №4 г. Брест (адрес 2035)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-16 14:48:24+03'),
  (1395, 'admin', 'device', 'Включение', 'Включение: ТП №4 г. Брест (адрес 2032)', 'ТП №4 г. Брест (адрес 2032)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-16 04:46:31+03'),
  (1394, 'admin', 'device', 'Включение', 'Включение: ТП №2 г. Брест (адрес 2036)', 'ТП №2 г. Брест (адрес 2036)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-16 04:41:18+03'),
  (1393, 'admin', 'device', 'Включение', 'Включение: ТП №2 г. Брест (адрес 2032)', 'ТП №2 г. Брест (адрес 2032)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-16 03:59:33+03'),
  (1392, 'admin', 'device', 'Отключение', 'Отключение: ТП №2 г. Брест (адрес 2031)', 'ТП №2 г. Брест (адрес 2031)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-16 01:12:15+03'),
  (1391, 'admin', 'device', 'Отключение', 'Отключение: ТП №4 г. Брест (адрес 2031)', 'ТП №4 г. Брест (адрес 2031)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-16 00:58:10+03'),
  (1390, 'admin', 'device', 'Отключение', 'Отключение: ТП №2 г. Брест (адрес 2035)', 'ТП №2 г. Брест (адрес 2035)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-16 00:51:30+03'),
  (1389, 'admin', 'device', 'Включение', 'Включение: ТП №4 г. Брест (адрес 2040)', 'ТП №4 г. Брест (адрес 2040)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-14 01:56:26+03'),
  (1388, 'admin', 'device', 'Включение', 'Включение: ТП №4 г. Брест (адрес 2036)', 'ТП №4 г. Брест (адрес 2036)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-14 01:56:21+03'),
  (1387, 'admin', 'device', 'Включение', 'Включение: ТП №1 г. Брест (адрес 2032)', 'ТП №1 г. Брест (адрес 2032)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-14 01:56:01+03'),
  (1386, 'admin', 'device', 'Отключение', 'Отключение: ТП №1 г. Брест (адрес 2031)', 'ТП №1 г. Брест (адрес 2031)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-14 01:37:25+03'),
  (1385, 'admin', 'device', 'Отключение', 'Отключение: ТП №4 г. Брест (адрес 2039)', 'ТП №4 г. Брест (адрес 2039)', '192.168.10.111', 'success', 'success', 'audit', '2026-07-14 00:50:33+03'),
  (1384, 'gai', 'device', 'Редактирование параметра', 'Редактирование параметра: 0,6 кВ запасной выключатель (ЗВ) ячейка №1', '0,6 кВ запасной выключатель (ЗВ) ячейка №1', '192.168.10.112', 'success', 'success', 'audit', '2026-07-13 18:42:10+03'),
  (1383, 'smart_city', 'substation', 'Редактирование подстанции', 'Редактирование подстанции: ТП №4 г. Брест (адрес 2036)', 'ТП №4 г. Брест (адрес 2036)', '192.168.10.113', 'success', 'success', 'audit', '2026-07-13 17:15:45+03'),
  (1382, 'admin', 'device', 'Создание устройства', 'Создание устройства: 0,6 кВ катодный выключатель №1 (КВ 1) ячейка №1', '0,6 кВ катодный выключатель №1 (КВ 1) ячейка №1', '192.168.10.111', 'success', 'success', 'audit', '2026-07-12 10:22:00+03'),
  (1381, 'gai', 'device', 'Удаление устройства', 'Удаление устройства: 0,6 кВ линейный выключатель (ЛВ 2) ячейка №2, Ф-32', '0,6 кВ линейный выключатель (ЛВ 2) ячейка №2, Ф-32', '192.168.10.112', 'success', 'success', 'audit', '2026-07-11 09:18:30+03')
on conflict (audit_number) where audit_number is not null do update
set actor_login = excluded.actor_login,
    entity_type = excluded.entity_type,
    action = excluded.action,
    message = excluded.message,
    object_name = excluded.object_name,
    ip_address = excluded.ip_address,
    status = excluded.status,
    severity = excluded.severity,
    scope = excluded.scope,
    created_at = excluded.created_at;
`

export async function initDatabase() {
  await db.query(schemaSql)
  await db.query(seedSql)
}
