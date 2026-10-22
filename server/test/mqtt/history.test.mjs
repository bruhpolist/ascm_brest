import assert from 'node:assert/strict'
import { test } from 'node:test'

test('PostgreSQL history, latest partial state, aggregation and cursor pages', { skip: process.env.MQTT_TEST_DB !== 'true' }, async () => {
  const { db } = await import('../../src/db.ts')
  const { storeMessage, getDeviceStates, getTelemetryHistory, listMessagePage } = await import('../../src/modules/mqtt/repository.ts')
  const connection = await db.connect()
  const originalQuery = db.query
  try {
    // Все записи изолированы во временных таблицах одного соединения, рабочие данные не меняются.
    await connection.query(`create temp table mqtt_messages (
      id bigserial primary key, topic text not null, raw_payload text not null,
      encoding text not null, parsed_payload jsonb, qos int not null, retained boolean not null, received_at timestamptz not null, device_topic text, telemetry_payload jsonb not null default '{}'::jsonb
    )`)
    await connection.query(`create temp table mqtt_device_states (
      topic text primary key, payload jsonb not null, field_times jsonb not null,
      received_at timestamptz not null, retained boolean not null, last_message_id bigint not null
    )`)
    db.query = (...args) => connection.query(...args)
    await connection.query(`create temp table mqtt_metric_limits (
      topic text, key text, min double precision, max double precision, critical double precision,
      critical_direction text default 'above'
    )`)
    const topic = 'lora/am319/test'
    const deviceTopic = 'lora/test'
    async function write(payload, receivedAt, messageTopic = topic) {
      await storeMessage({ topic: messageTopic, parsedPayload: payload, rawPayload: JSON.stringify(payload),
        encoding: 'utf8', qos: 0, retained: false, receivedAt })
    }
    await write({ temperature: 20, humidity: 40, device: 'AM319' }, '2026-10-15T10:00:00Z')
    await write({ temperature: 24 }, '2026-10-15T10:01:00Z')
    await write({ humidity: 50 }, '2026-10-15T10:02:00Z')
    await write({ temperature: 99 }, '2026-10-15T10:02:00Z', 'raw/am319/test')
    await connection.query(`insert into mqtt_metric_limits (topic,key,min,max,critical,critical_direction)
      values ('lora/test','temperature',0,30,18,'above')`)
    const [state] = await getDeviceStates()
    assert.equal(state.fields.find(field => field.key === 'temperature').value, 24)
    assert.equal(state.fields.find(field => field.key === 'temperature').isCritical, true)
    assert.equal(state.fields.find(field => field.key === 'temperature').limits.max, 30)
    assert.equal(state.fields.find(field => field.key === 'humidity').isCritical, false)
    assert.equal(state.fields.find(field => field.key === 'humidity').value, 50)
    assert.equal(Date.parse(state.fields.find(field => field.key === 'temperature').updatedAt), Date.parse('2026-10-15T10:01:00Z'))
    const day = await getTelemetryHistory('day', new Date('2026-10-15T11:00:00Z'), topic)
    const temperature = day.series.find(series => series.key === 'temperature').points[0]
    assert.deepEqual(temperature, { time: '2026-10-15T10:00:00.000Z', average: 22, min: 20, max: 24, count: 2 })
    assert.equal((await getTelemetryHistory('day', new Date('2026-10-14T11:00:00Z'))).series.length, 0)
    const exact = await getTelemetryHistory('custom', new Date('2026-10-15T10:01:00Z'), topic, new Date('2026-10-15T10:00:30Z'))
    assert.equal(exact.bucketSeconds, 1)
    assert.equal(exact.series.find(series => series.key === 'temperature').points.length, 1)
    assert.equal(exact.series.find(series => series.key === 'temperature').points[0].average, 24)
    assert.equal(exact.series.find(series => series.key === 'temperature').points[0].time, '2026-10-15T10:01:00.000Z')
    for (const period of ['week', 'month']) assert((await getTelemetryHistory(period, new Date('2026-10-15T11:00:00Z'))).series.length > 0)
    const first = await listMessagePage({ limit: 2 })
    assert.equal(first.messages.length, 2)
    assert.equal(first.hasMore, true)
    assert.deepEqual(first.messages[0].previousPayload, { temperature: 24 })
    const next = await listMessagePage({ limit: 2, before: first.nextCursor })
    assert.equal(next.messages.length, 1)
    assert.equal(next.hasMore, false)
    assert(!first.messages.some(message => message.id === next.messages[0].id))
    assert.equal((await listMessagePage({ limit: 50, search: 'AM319' })).messages.length, 3)
    assert.equal((await listMessagePage({ limit: 50, from: '2026-10-15T10:01:30Z' })).messages.length, 1)
    assert.equal((await listMessagePage({ limit: 50, topic: 'raw/am319/test' })).messages.length, 0)
    // ID передаётся строкой, но сортироваться должен как bigint, а не лексикографически.
    for (let index = 0; index < 10; index++) await write({ temperature: index }, '2026-10-15T10:03:00Z')
    assert.deepEqual((await listMessagePage({ limit: 2 })).messages.map(message => message.id), ['13', '12'])
    await write({ temperature: 5 }, '2026-10-15T10:03:00Z', 'lora/em300th/other')
    assert.equal((await getDeviceStates()).length, 2)
    const scoped = await getDeviceStates(deviceTopic)
    assert.equal(scoped.length, 1)
    assert.equal(scoped[0].topic, deviceTopic)
    assert.equal((await getDeviceStates('lora/missing-device')).length, 0)
    const scopedHistory = await getTelemetryHistory('hour', new Date('2026-10-15T11:00:00Z'), topic)
    assert(scopedHistory.series.every(series => series.topic === deviceTopic))
    await write(22.6, '2026-10-15T10:04:00Z', 'lora/temperature/scalar-device')
    await write(43.5, '2026-10-15T10:05:00Z', 'lora/humidity/scalar-device')
    const [scalar] = await getDeviceStates('lora/scalar-device')
    assert.equal(scalar.fields.find(field => field.key === 'temperature').value, 22.6)
    assert.equal(scalar.fields.find(field => field.key === 'humidity').value, 43.5)
    const raw = await listMessagePage({ limit: 10, topic: 'lora/scalar-device' })
    assert.equal(raw.messages.length, 2)
    assert.equal(raw.messages[0].parsedPayload, 43.5)
    assert.equal(raw.messages[0].telemetryPayload.humidity, 43.5)
    const scalarHistory = await getTelemetryHistory('hour', new Date('2026-10-15T11:00:00Z'), 'lora/scalar-device')
    assert.equal(scalarHistory.series.length, 2)
    assert(scalarHistory.series.every(series => series.topic === 'lora/scalar-device'))
    const visibleCount = (await getDeviceStates()).length
    await write({ devEUI: 'empty-device' }, '2026-10-15T10:05:00Z', '/lora')
    await write({ devEUI: '24e124136056a19a', deviceName: 'EM300-TH_ServerRoom', temperature: 99 }, '2026-10-15T10:05:00Z', '/lora')
    assert.equal((await getDeviceStates()).length, visibleCount)
    assert.equal((await getDeviceStates('lora/empty-device')).length, 0)
    assert.equal((await getDeviceStates('lora/24e124136056a19a')).length, 0)
    const charts = await getTelemetryHistory('hour', new Date('2026-10-15T11:00:00Z'))
    assert(!charts.series.some(series => series.topic === 'lora/24e124136056a19a'))
    assert.equal((await listMessagePage({ limit: 50, topic: 'lora/24e124136056a19a' })).messages.length, 1)

  } finally {
    db.query = originalQuery
    await connection.query('drop table if exists pg_temp.mqtt_device_states, pg_temp.mqtt_messages, pg_temp.mqtt_metric_limits')
    connection.release()
    await db.end()
  }
})
