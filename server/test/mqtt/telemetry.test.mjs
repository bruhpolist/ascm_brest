import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildDeviceState, describeMetric, historyRange } from '../../src/modules/mqtt/telemetry.ts'

test('devices without payload identity use decoded topic model and EUI', () => {
  const device = buildDeviceState({ topic: 'decoded/em411-rdl/24e124626f457204',
    payload: { level_mm: 0, distance_mm: 379, battery: 100, alarm: 1 },
    fieldTimes: { level_mm: '2026-10-15T10:00:00Z' }, receivedAt: '2026-10-15T11:00:00Z', retained: false })
  assert.equal(device.deviceId, '24e124626f457204')
  assert.equal(device.name, 'EM411-RDL')
  assert.equal(device.fields.find(field => field.key === 'level_mm').value, 0)
  assert.equal(device.fields.find(field => field.key === 'level_mm').updatedAt, '2026-10-15T10:00:00Z')
  assert.equal(device.fields.find(field => field.key === 'alarm').chart, false)
})

test('PM2.5 aliases match but TVOC modes and units stay separate', () => {
  assert.equal(describeMetric('pm25', 'decoded/am319/a').key, describeMetric('pm2_5', 'decoded/gs601/b').key)
  assert.notEqual(describeMetric('tvoc', 'decoded/am319/a').key, describeMetric('tvoc', 'decoded/gs601/b').key)
  assert.equal(describeMetric('tvoc', 'decoded/am319/a').unit, '')
  assert.equal(describeMetric('tvoc', 'decoded/gs601/b').unit, 'мкг/м³')
  assert.equal(describeMetric('fCnt', 'decoded/a'), null)
  assert.equal(describeMetric('alarm', 'decoded/a'), null)
})

test('day, week and 30-day windows and buckets are explicit and stable', () => {
  const end = new Date('2026-10-15T12:00:00Z')
  for (const [period, days, bucket] of [['day', 1, 300], ['week', 7, 1800], ['month', 30, 7200]]) {
    const range = historyRange(period, end)
    assert.equal(Date.parse(range.to) - Date.parse(range.from), days * 86400000)
    assert.equal(range.bucketSeconds, bucket)
    assert.equal(end.toISOString(), '2026-10-15T12:00:00.000Z')
  }
})

test('short and custom intervals keep second resolution and reject invalid windows', () => {
  const end = new Date('2026-10-15T12:00:00Z')
  for (const [period, seconds, bucket] of [['15m', 900, 5], ['hour', 3600, 10], ['6h', 21600, 60]]) {
    const range = historyRange(period, end)
    assert.equal(Date.parse(range.to) - Date.parse(range.from), seconds * 1000)
    assert.equal(range.bucketSeconds, bucket)
  }
  assert.equal(historyRange('custom', end, new Date('2026-10-15T11:59:00Z')).bucketSeconds, 1)
  for (const start of [undefined, new Date('invalid'), end, new Date('2026-10-15T12:00:01Z'), new Date('2024-01-01T00:00:00Z')]) {
    assert.throws(() => historyRange('custom', end, start), RangeError)
  }
})

test('known EM411-RDL distance uses mm without assigning units to other LoRa sources', () => {
  const metric = describeMetric('distance', 'lora/24e124626f457204')
  assert.equal(metric.unit, 'мм')
  assert.equal(metric.key, 'distance')
  assert.equal(describeMetric('distance', 'lora/distance/24e124626f457204').unit, 'мм')
  assert.equal(describeMetric('distance', 'lora/another-device').unit, '')
  assert.equal(describeMetric('pressure', 'lora/24e124126f474304').unit, 'кПа')
  assert.equal(describeMetric('water', 'lora/24e124136056531c').unit, 'м³')
})
