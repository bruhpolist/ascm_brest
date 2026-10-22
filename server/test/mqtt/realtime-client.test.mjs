import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRealtimeClient } from '../../../client/src/shared/api/realtime-client.ts'
import { shouldRefreshMqttResource } from '../../../client/src/pages/mqtt-telemetry/model/realtime-resource.ts'

test('all subscribers share one socket; authenticated ready and reconnect restore subscribers', async (t) => {
  const original = globalThis.WebSocket
  const sockets = []
  class FakeSocket extends EventTarget {
    constructor() { super(); sockets.push(this) }
    close() { this.closed = true }
    emit(data) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(data) })) }
    disconnect(code) { const event = new Event('close'); Object.assign(event, { code }); this.dispatchEvent(event) }
  }
  globalThis.WebSocket = FakeSocket
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const client = createRealtimeClient('ws://test/ws')
    const a = [], b = []
    const offA = client.subscribe(event => a.push(event))
    const offB = client.subscribe(event => b.push(event))
    assert.equal(sockets.length, 1)
    assert.equal(client.getStatus(), 'connecting')
    sockets[0].emit({ type: 'realtime:ready' })
    assert.equal(client.getStatus(), 'connected')
    sockets[0].emit({ type: 'mqtt:changed', topics: ['lora/a'] })
    assert.deepEqual(a, b)
    sockets[0].disconnect(1006)
    assert.equal(client.getStatus(), 'disconnected')
    t.mock.timers.tick(1500)
    assert.equal(sockets.length, 2)
    sockets[1].emit({ type: 'realtime:ready' })
    assert.equal(a.filter(event => event.type === 'realtime:ready').length, 2)
    offA()
    assert(!sockets[1].closed)
    sockets[1].disconnect(4001)
    t.mock.timers.tick(60000)
    assert.equal(sockets.length, 2)
    client.restart()
    assert.equal(sockets.length, 3)
    offB()
    assert(sockets[2].closed)
    t.mock.timers.tick(60000)
    assert.equal(sockets.length, 3)
  } finally { globalThis.WebSocket = original; t.mock.timers.reset() }
})

test('MQTT refreshes relevant topics and status independently; ready resynchronizes live resources', () => {
  const change = { type: 'mqtt:changed', topics: ['lora/a', 'lora/temperature/a'] }
  assert(shouldRefreshMqttResource('/mqtt/devices', change))
  assert(shouldRefreshMqttResource('/mqtt/history?topic=lora%2Fa', change))
  assert(shouldRefreshMqttResource('/mqtt/messages?topic=lora%2Ftemperature%2Fa', change))
  assert(!shouldRefreshMqttResource('/mqtt/history?topic=lora%2Fb', change))
  assert(!shouldRefreshMqttResource('/mqtt/history', { type: 'mqtt:status' }))
  assert(shouldRefreshMqttResource('/mqtt/devices', { type: 'mqtt:status' }))
  assert(shouldRefreshMqttResource('/mqtt/history', { type: 'realtime:ready' }))
  assert(!shouldRefreshMqttResource('/mqtt/history', { type: 'alarms:changed' }))
})
