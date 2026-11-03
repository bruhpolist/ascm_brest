import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeLoraMessage, decodeEm300Th } from '../../src/modules/mqtt/lora.ts'
import { buildDeviceState } from '../../src/modules/mqtt/telemetry.ts'
const packet = (topic, parsedPayload) => ({ topic, parsedPayload, rawPayload: JSON.stringify(parsedPayload), encoding: 'utf8', qos: 0, retained: true, receivedAt: '2026-10-16T10:00:00Z' })

test('scalar lora measurements share identity and retain zero', () => {
  const first = normalizeLoraMessage(packet('lora/temperature/abc', 22.6))
  const second = normalizeLoraMessage(packet('lora/humidity/abc', 43.5))
  assert.equal(first.deviceTopic, 'lora/abc')
  assert.equal(second.deviceTopic, first.deviceTopic)
  assert.deepEqual(first.payload, { temperature: 22.6, devEUI: 'abc' })
  assert.equal(normalizeLoraMessage(packet('lora/active_power/abc', 0)).payload.active_power, 0)
})

test('real EM300-TH frame exposes measurements without modifying the original envelope', () => {
  const original = { devEUI: '24e124136056a19a', deviceName: 'EM300-TH_ServerRoom', fPort: 85, data: 'AXVkA2cRAQRoUg==', time: '2026-07-06T10:00:23' }
  const message = packet('/lora', original)
  const normalized = normalizeLoraMessage(message)
  assert.equal(normalized.deviceTopic, 'lora/24e124136056a19a')
  assert.equal(normalized.payload.temperature, 27.3)
  assert.equal(normalized.payload.humidity, 41)
  assert.equal(normalized.payload.battery, 100)
  assert.deepEqual(message.parsedPayload, original)
  assert.equal(normalizeLoraMessage(packet('/lora', { ...original, deviceName: 'unknown' })).payload.temperature, undefined)
  assert.equal(normalizeLoraMessage(packet('/lora', { ...original, fPort: 1 })).payload.temperature, undefined)
  assert.deepEqual(decodeEm300Th('not base64'), {})
  assert.deepEqual(decodeEm300Th(Buffer.from([3, 0x67, 0xff]).toString('base64')), {})
  assert.equal(decodeEm300Th(Buffer.from([3, 0x67, 0x9c, 0xff]).toString('base64')).temperature, -10)
})

test('lora pressure and cumulative water volume use confirmed units without changing values', () => {
  const state = buildDeviceState({ topic: 'lora/abc', payload: { devEUI: 'abc', pressure: 208, water: 5.4, position: 1 }, fieldTimes: {}, receivedAt: '2026-10-16T10:00:00Z', retained: false })
  assert.equal(state.fields.find(field => field.key === 'pressure').unit, 'кПа')
  assert.equal(state.fields.find(field => field.key === 'pressure').value, 208)
  assert.equal(state.fields.find(field => field.key === 'water').unit, 'м³')
  assert.equal(state.fields.find(field => field.key === 'water').value, 5.4)
  assert.equal(state.fields.find(field => field.key === 'water').label, 'Объём воды')
  assert.equal(state.fields.find(field => field.key === 'position').chart, false)
})
