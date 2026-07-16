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
  ('Диспетчер', 'Мониторинг и управление аварийными ситуациями', '{"users":["view"],"devices":["view","manage"],"alarms":["view","approve","close"]}'::jsonb),
  ('Инженер', 'Настройка и обслуживание устройств', '{"devices":["view","create","edit","manage"],"configurations":["view","edit","apply"]}'::jsonb),
  ('Наблюдатель', 'Только просмотр состояния системы', '{"devices":["view"],"alarms":["view"],"logs":["view"]}'::jsonb)
on conflict (name) do update
set description = excluded.description,
    permissions = excluded.permissions,
    updated_at = now();

with role_refs as (
  select id, name from roles
)
insert into users (full_name, email, role_id, status, last_login_at)
values
  ('Иванов Алексей Петрович', 'ivanov@scada.ru', (select id from role_refs where name = 'Диспетчер'), 'active', '2026-02-27 08:00:00+03'),
  ('Петрова Мария Сергеевна', 'petrova@scada.ru', (select id from role_refs where name = 'Администратор'), 'active', '2026-02-26 18:32:00+03'),
  ('Леонов Кирилл Степанович', 'leonov@scada.ru', (select id from role_refs where name = 'Диспетчер'), 'active', '2026-02-27 07:15:00+03'),
  ('Смирнова Ольга Николаевна', 'smirnova@scada.ru', (select id from role_refs where name = 'Наблюдатель'), 'inactive', '2026-02-25 12:10:00+03'),
  ('Козлов Дмитрий Иванович', 'kozlov@scada.ru', (select id from role_refs where name = 'Инженер'), 'active', '2026-02-24 09:44:00+03'),
  ('Морозов Виктор Александрович', 'morozov@scada.ru', (select id from role_refs where name = 'Инженер'), 'blocked', '2026-02-19 11:30:00+03')
on conflict (email) do update
set full_name = excluded.full_name,
    role_id = excluded.role_id,
    status = excluded.status,
    last_login_at = excluded.last_login_at,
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
on conflict (audit_number) do update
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
