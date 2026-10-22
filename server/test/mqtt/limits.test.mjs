import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exceedsCritical, validateMetricSettings } from '../../src/modules/mqtt/limits.ts'

test('critical limits include equality, retain zero, support low alarms and ignore unconfigured/non-numeric values', () => {
  const rule = { min: 0, max: 30, critical: 18, criticalDirection: 'above' }
  assert(exceedsCritical(20, rule))
  assert(exceedsCritical(18, rule))
  assert(!exceedsCritical(17, rule))
  assert(exceedsCritical(0, { ...rule, critical: 0, criticalDirection: 'below' }))
  assert(!exceedsCritical(20, { ...rule, critical: null }))
  assert(!exceedsCritical('20', rule))
  assert(!exceedsCritical(NaN, rule))
  assert(!exceedsCritical(20))
})

test('settings validate finite ranges, distinct device identities and optional thresholds', () => {
  const row = { topic: 'lora/test', key: 'temperature', min: 0, max: 30, critical: 18, criticalDirection: 'above' }
  assert.equal(validateMetricSettings([row, { ...row, topic: 'lora/other' }]).length, 2)
  assert.equal(validateMetricSettings([{ ...row, min: null, max: null, critical: null }])[0].critical, null)
  for (const patch of [{ min: 31 }, { min: 30 }, { max: Infinity }, { critical: NaN }, { critical: '18' }, { criticalDirection: 'either' }]) {
    assert.throws(() => validateMetricSettings([{ ...row, ...patch }]))
  }
  assert.throws(() => validateMetricSettings([row, row]))
})

test('independent MQTT persistence and notification transitions use only ordinary publications', { skip: process.env.MQTT_TEST_DB !== 'true' }, async () => {
  const { db } = await import('../../src/db.ts')
  const { saveMetricSettings, getMetricSettings } = await import('../../src/modules/mqtt/settings.ts')
  const { evaluateMqttAlerts } = await import('../../src/modules/mqtt/alerts.ts')
  const connection = await db.connect()
  const originalQuery = db.query, originalConnect = db.connect
  const tables = ['mqtt_metric_alert_states', 'mqtt_metric_limits', 'notifications', 'users', 'user_notification_settings', 'configuration_data_sections']
  try {
    await connection.query(`create temp table mqtt_metric_limits (
      topic text, key text, min double precision, max double precision, critical double precision,
      critical_direction text default 'above', updated_at timestamptz default now(),primary key(topic,key));
      create temp table mqtt_metric_alert_states (
      topic text,key text,active boolean,updated_at timestamptz default now(),primary key(topic,key));
      create temp table users (id text,status text);
      create temp table user_notification_settings (user_id text, enabled boolean,channel_in_app boolean,
      quiet_hours_enabled boolean,quiet_hours_start time,quiet_hours_end time);
      create temp table notifications (id bigint generated always as identity,user_id text,type text,title text,message text,
      priority text,payload jsonb,status text default 'unread',created_at timestamptz default now());
      create temp table configuration_data_sections (payload jsonb);
      insert into configuration_data_sections values ('{"original":true}');
      insert into users values ('user','active');
      insert into user_notification_settings values ('user',true,true,false,'22:00','08:00');`)
    db.query = (...args) => connection.query(...args)
    db.connect = async () => ({ query: (...args) => connection.query(...args), release() {} })
    const rule = { topic: 'lora/test', key: 'temperature', min: 0, max: 30, critical: 18, criticalDirection: 'above' }
    await saveMetricSettings([rule])
    assert.deepEqual(await getMetricSettings(), [rule])
    assert.deepEqual((await connection.query('select payload from configuration_data_sections')).rows[0].payload, { original: true })
    const message = value => ({ topic: 'lora/temperature/test', rawPayload: String(value), parsedPayload: value,
      encoding: 'utf8', qos: 1, retained: false, receivedAt: new Date().toISOString() })
    const count = async () => (await connection.query('select count(*)::int as n from notifications')).rows[0].n
    await evaluateMqttAlerts(message(20))
    assert.equal(await count(), 1)
    await evaluateMqttAlerts(message(22))
    assert.equal(await count(), 1)
    await evaluateMqttAlerts(message(17))
    await evaluateMqttAlerts(message(18))
    assert.equal(await count(), 2)
    await evaluateMqttAlerts({ ...message(99), retained: true })
    assert.equal(await count(), 2)
    // Новый критический порог переинициализирует состояние; диапазон графика — нет.
    await saveMetricSettings([{ ...rule, max: 40 }])
    await evaluateMqttAlerts(message(20))
    assert.equal(await count(), 2)
    await saveMetricSettings([{ ...rule, critical: 19 }])
    await evaluateMqttAlerts(message(20))
    assert.equal(await count(), 3)
    await saveMetricSettings([{ ...rule, critical: null }])
    await evaluateMqttAlerts(message(99))
    assert.equal(await count(), 3)
    await saveMetricSettings([{ ...rule, key: 'socket_status', min: 0, max: 1, critical: 0, criticalDirection: 'below' }])
    await evaluateMqttAlerts({ ...message(0), topic: 'lora/socket_status/test' })
    assert.equal(await count(), 4)
  } finally {
    db.query = originalQuery; db.connect = originalConnect
    await connection.query(`drop table if exists ${tables.map(name => `pg_temp.${name}`).join(',')}`)
    connection.release(); await db.end()
  }
})
