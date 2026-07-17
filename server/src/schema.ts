import { db } from './db.js'

const schemaSql = `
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
  ip_address text not null,
  email text,
  reason text not null,
  blocked_until timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists auth_ip_blocks_lookup_idx
on auth_ip_blocks (ip_address, email, blocked_until);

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

create unique index if not exists logs_message_created_at_unique_idx
on logs (message, created_at);

create unique index if not exists logs_audit_number_unique_idx
on logs (audit_number)
where audit_number is not null;
`

const seedSql = `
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

insert into substations (code, name, voltage_kv, status)
values
  ('ПС-01', 'Западная', 10.1, 'online'),
  ('ПС-02', 'Северная', 10.2, 'online'),
  ('ПС-03', 'Центральная', 10.0, 'online'),
  ('ПС-04', 'Восточная', 10.3, 'online'),
  ('ПС-06', 'Юго-Восточная', 10.4, 'online'),
  ('ПС-07', 'Южная', 9.8, 'unstable'),
  ('ПС-08', 'Аварийная', 9.4, 'alarm'),
  ('ПС-10', 'Ленинская', 10.1, 'online')
on conflict (code) do update
set name = excluded.name,
    voltage_kv = excluded.voltage_kv,
    status = excluded.status,
    updated_at = now();

with sub_refs as (
  select id, code from substations
)
insert into devices (substation_id, inventory_number, name, type, status)
values
  ((select id from sub_refs where code = 'ПС-01'), 'TR-PS01-01', 'Трансформатор 1', 'transformer', 'online'),
  ((select id from sub_refs where code = 'ПС-02'), 'TR-PS02-01', 'Трансформатор 1', 'transformer', 'online'),
  ((select id from sub_refs where code = 'ПС-04'), 'SW-PS04-02', 'Выключатель 2', 'switch', 'online'),
  ((select id from sub_refs where code = 'ПС-06'), 'RTU-PS06-01', 'Контроллер RTU', 'controller', 'online'),
  ((select id from sub_refs where code = 'ПС-08'), 'TR-PS08-01', 'Трансформатор 1', 'transformer', 'alarm')
on conflict (inventory_number) do update
set name = excluded.name,
    type = excluded.type,
    status = excluded.status,
    substation_id = excluded.substation_id,
    updated_at = now();

with sub_refs as (
  select id, code from substations
),
device_refs as (
  select d.id, s.code from devices d join substations s on s.id = d.substation_id
)
insert into geo_data (device_id, substation_id, latitude, longitude, marker_color)
values
  ((select id from device_refs where code = 'ПС-01' limit 1), (select id from sub_refs where code = 'ПС-01'), 53.935000, 27.405000, 'green'),
  ((select id from device_refs where code = 'ПС-02' limit 1), (select id from sub_refs where code = 'ПС-02'), 53.984000, 27.535000, 'green'),
  (null, (select id from sub_refs where code = 'ПС-03'), 53.895000, 27.493000, 'green'),
  ((select id from device_refs where code = 'ПС-04' limit 1), (select id from sub_refs where code = 'ПС-04'), 53.914000, 27.625000, 'green'),
  ((select id from device_refs where code = 'ПС-06' limit 1), (select id from sub_refs where code = 'ПС-06'), 53.851000, 27.665000, 'green'),
  (null, (select id from sub_refs where code = 'ПС-07'), 53.742000, 27.423000, 'yellow'),
  ((select id from device_refs where code = 'ПС-08' limit 1), (select id from sub_refs where code = 'ПС-08'), 53.805000, 27.525000, 'red'),
  (null, (select id from sub_refs where code = 'ПС-10'), 53.774000, 27.601000, 'green')
on conflict do nothing;

insert into logs (audit_number, actor_login, entity_type, action, message, object_name, ip_address, status, severity, created_at)
values
  (1397, 'admin', 'device', 'Включение', 'Включение: ТП №4 г. Брест (адрес 2036)', 'ТП №4 г. Брест (адрес 2036)', '192.168.10.111', 'success', 'success', '2026-07-16 14:56:00+03'),
  (1396, 'admin', 'device', 'Отключение', 'Отключение: ТП №4 г. Брест (адрес 2035)', 'ТП №4 г. Брест (адрес 2035)', '192.168.10.111', 'success', 'success', '2026-07-16 14:48:24+03'),
  (1395, 'admin', 'device', 'Включение', 'Включение: ТП №4 г. Брест (адрес 2032)', 'ТП №4 г. Брест (адрес 2032)', '192.168.10.111', 'success', 'success', '2026-07-16 04:46:31+03'),
  (1394, 'admin', 'device', 'Включение', 'Включение: ТП №2 г. Брест (адрес 2036)', 'ТП №2 г. Брест (адрес 2036)', '192.168.10.111', 'success', 'success', '2026-07-16 04:41:18+03'),
  (1393, 'admin', 'device', 'Включение', 'Включение: ТП №2 г. Брест (адрес 2032)', 'ТП №2 г. Брест (адрес 2032)', '192.168.10.111', 'success', 'success', '2026-07-16 03:59:33+03'),
  (1392, 'admin', 'device', 'Отключение', 'Отключение: ТП №2 г. Брест (адрес 2031)', 'ТП №2 г. Брест (адрес 2031)', '192.168.10.111', 'success', 'success', '2026-07-16 01:12:15+03'),
  (1391, 'admin', 'device', 'Отключение', 'Отключение: ТП №4 г. Брест (адрес 2031)', 'ТП №4 г. Брест (адрес 2031)', '192.168.10.111', 'success', 'success', '2026-07-16 00:58:10+03'),
  (1390, 'admin', 'device', 'Отключение', 'Отключение: ТП №2 г. Брест (адрес 2035)', 'ТП №2 г. Брест (адрес 2035)', '192.168.10.111', 'success', 'success', '2026-07-16 00:51:30+03'),
  (1389, 'admin', 'device', 'Включение', 'Включение: ТП №4 г. Брест (адрес 2040)', 'ТП №4 г. Брест (адрес 2040)', '192.168.10.111', 'success', 'success', '2026-07-14 01:56:26+03'),
  (1388, 'admin', 'device', 'Включение', 'Включение: ТП №4 г. Брест (адрес 2036)', 'ТП №4 г. Брест (адрес 2036)', '192.168.10.111', 'success', 'success', '2026-07-14 01:56:21+03'),
  (1387, 'admin', 'device', 'Включение', 'Включение: ТП №1 г. Брест (адрес 2032)', 'ТП №1 г. Брест (адрес 2032)', '192.168.10.111', 'success', 'success', '2026-07-14 01:56:01+03'),
  (1386, 'admin', 'device', 'Отключение', 'Отключение: ТП №1 г. Брест (адрес 2031)', 'ТП №1 г. Брест (адрес 2031)', '192.168.10.111', 'success', 'success', '2026-07-14 01:37:25+03'),
  (1385, 'admin', 'device', 'Отключение', 'Отключение: ТП №4 г. Брест (адрес 2039)', 'ТП №4 г. Брест (адрес 2039)', '192.168.10.111', 'success', 'success', '2026-07-14 00:50:33+03'),
  (1384, 'gai', 'device', 'Редактирование параметра', 'Редактирование параметра: 0,6 кВ запасной выключатель (ЗВ) ячейка №1', '0,6 кВ запасной выключатель (ЗВ) ячейка №1', '192.168.10.112', 'success', 'success', '2026-07-13 18:42:10+03'),
  (1383, 'smart_city', 'substation', 'Редактирование подстанции', 'Редактирование подстанции: ТП №4 г. Брест (адрес 2036)', 'ТП №4 г. Брест (адрес 2036)', '192.168.10.113', 'success', 'success', '2026-07-13 17:15:45+03'),
  (1382, 'admin', 'device', 'Создание устройства', 'Создание устройства: 0,6 кВ катодный выключатель №1 (КВ 1) ячейка №1', '0,6 кВ катодный выключатель №1 (КВ 1) ячейка №1', '192.168.10.111', 'success', 'success', '2026-07-12 10:22:00+03'),
  (1381, 'gai', 'device', 'Удаление устройства', 'Удаление устройства: 0,6 кВ линейный выключатель (ЛВ 2) ячейка №2, Ф-32', '0,6 кВ линейный выключатель (ЛВ 2) ячейка №2, Ф-32', '192.168.10.112', 'success', 'success', '2026-07-11 09:18:30+03')
on conflict (audit_number) where audit_number is not null do update
set actor_login = excluded.actor_login,
    entity_type = excluded.entity_type,
    action = excluded.action,
    message = excluded.message,
    object_name = excluded.object_name,
    ip_address = excluded.ip_address,
    status = excluded.status,
    severity = excluded.severity,
    created_at = excluded.created_at;
`

export async function initDatabase() {
  await db.query(schemaSql)
  await db.query(seedSql)
}
