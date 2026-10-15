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
      encoding text not null, parsed_payload jsonb, qos int not null, retained boolean not null, received_at timestamptz not null
    )`)
    await connection.query(`create temp table mqtt_device_states (
      topic text primary key, payload jsonb not null, field_times jsonb not null,
      received_at timestamptz not null, retained boolean not null, last_message_id bigint not null
    )`)
    db.query = (...args) => connection.query(...args)
    const topic = 'decoded/am319/test'
    async function write(payload, receivedAt, messageTopic = topic) {
      await storeMessage({ topic: messageTopic, parsedPayload: payload, rawPayload: JSON.stringify(payload),
        encoding: 'utf8', qos: 0, retained: false, receivedAt })
    }
    await write({ temperature: 20, humidity: 40, device: 'AM319' }, '2026-10-15T10:00:00Z')
    await write({ temperature: 24 }, '2026-10-15T10:01:00Z')
    await write({ humidity: 50 }, '2026-10-15T10:02:00Z')
    await write({ temperature: 99 }, '2026-10-15T10:02:00Z', 'raw/am319/test')
    const [state] = await getDeviceStates()
    assert.equal(state.fields.find(field => field.key === 'temperature').value, 24)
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
    await write({ temperature: 5 }, '2026-10-15T10:03:00Z', 'decoded/em300th/other')
    assert.equal((await getDeviceStates()).length, 2)
    const scoped = await getDeviceStates(topic)
    assert.equal(scoped.length, 1)
    assert.equal(scoped[0].topic, topic)
    assert.equal((await getDeviceStates('decoded/missing/device')).length, 0)
    const scopedHistory = await getTelemetryHistory('hour', new Date('2026-10-15T11:00:00Z'), topic)
    assert(scopedHistory.series.every(series => series.topic === topic))
  } finally {
    db.query = originalQuery
    await connection.query('drop table if exists pg_temp.mqtt_device_states, pg_temp.mqtt_messages')
    connection.release()
    await db.end()
  }
})
