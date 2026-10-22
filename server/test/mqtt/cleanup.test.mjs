import assert from 'node:assert/strict'
import { test } from 'node:test'

test('cleanup removes decoded and empty history, restores field freshness and enforces DB guards', { skip: process.env.MQTT_TEST_DB !== 'true' }, async () => {
  const { db } = await import('../../src/db.ts')
  const { storeMessage } = await import('../../src/modules/mqtt/repository.ts')
  const { mqttCleanupSql } = await import('../../src/modules/mqtt/cleanup.ts')
  const connection = await db.connect()
  const originalQuery = db.query
  try {
    await connection.query(`create temp table mqtt_messages (
      id bigserial primary key, topic text not null, raw_payload text not null,
      encoding text not null, parsed_payload jsonb, qos int not null, retained boolean not null,
      received_at timestamptz not null, device_topic text, telemetry_payload jsonb not null
    )`)
    await connection.query(`create temp table mqtt_device_states (
      topic text primary key, payload jsonb not null, field_times jsonb not null,
      received_at timestamptz not null, retained boolean not null, last_message_id bigint not null
    )`)
    db.query = (...args) => connection.query(...args)
    const message = { topic: 'lora/temperature/test', rawPayload: '0', parsedPayload: 0,
      encoding: 'utf8', qos: 1, retained: false, receivedAt: '2026-10-22T09:00:00Z' }
    await storeMessage(message)
    await storeMessage({ ...message, topic: 'lora/humidity/test', rawPayload: '40', parsedPayload: 40, receivedAt: '2026-10-22T09:01:00Z' })
    // Защита repository действует и при обходе worker.
    await storeMessage({ ...message, rawPayload: '', parsedPayload: null })
    await storeMessage({ ...message, rawPayload: ' \n\t', parsedPayload: null })
    await storeMessage({ ...message, topic: 'lora/decoded/test' })
    assert.equal((await connection.query('select count(*)::int as n from mqtt_messages')).rows[0].n, 2)
    // Имитируем старый архив, в котором пустые сообщения ещё сохранялись.
    await connection.query(`insert into mqtt_messages
      (topic, raw_payload, encoding, parsed_payload, qos, retained, received_at, device_topic, telemetry_payload)
      values
      ('decoded/test', '{"temperature":99}', 'utf8', '{"temperature":99}', 0, false, '2026-10-22T09:02:00Z', null, '{}'),
      ('lora/temperature/test', '', 'utf8', 'null', 0, false, '2026-10-22T09:03:00Z', 'lora/test', '{"devEUI":"test"}'),
      ('lora/temperature/empty', '  ', 'utf8', 'null', 0, false, '2026-10-22T09:03:00Z', 'lora/empty', '{"devEUI":"empty"}')`)
    await connection.query(`update mqtt_device_states set last_message_id=4, received_at='2026-10-22T09:03:00Z'`)
    await connection.query(`insert into mqtt_device_states values
      ('decoded/test', '{"temperature":99}', '{}', '2026-10-22T09:02:00Z', false, 3),
      ('lora/empty', '{"devEUI":"empty"}', '{}', '2026-10-22T09:03:00Z', false, 5)`)
    await connection.query(mqttCleanupSql)
    assert.equal((await connection.query('select count(*)::int as n from mqtt_messages')).rows[0].n, 2)
    const states = (await connection.query('select * from mqtt_device_states')).rows
    assert.equal(states.length, 1)
    assert.equal(states[0].topic, 'lora/test')
    assert.deepEqual(states[0].payload, { temperature: 0, humidity: 40, devEUI: 'test' })
    assert.equal(new Date(states[0].received_at).toISOString(), '2026-10-22T09:01:00.000Z')
    assert.equal(new Date(states[0].field_times.temperature).toISOString(), '2026-10-22T09:00:00.000Z')
    assert.equal(String(states[0].last_message_id), '2')
    for (const [topic, raw] of [['lora/temperature/test', ''], ['lora/temperature/test', ' \n\t'], ['lora/decoded/test', '5']]) {
      await assert.rejects(connection.query(`insert into mqtt_messages
        (topic, raw_payload, encoding, parsed_payload, qos, retained, received_at, telemetry_payload)
        values ($1, $2, 'utf8', 'null', 0, false, now(), '{}')`, [topic, raw]), { code: '23514' })
    }
    await storeMessage({ ...message, receivedAt: '2026-10-22T09:04:00Z' })
    assert.equal((await connection.query('select count(*)::int as n from mqtt_messages')).rows[0].n, 3)
  } finally {
    db.query = originalQuery
    await connection.query('drop table if exists pg_temp.mqtt_device_states, pg_temp.mqtt_messages')
    connection.release()
    await db.end()
  }
})
