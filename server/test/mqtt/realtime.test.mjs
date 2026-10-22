import assert from 'node:assert/strict'
import { test } from 'node:test'
import http from 'node:http'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import WebSocket from 'ws'
import { db } from '../../src/db.ts'
import { config } from '../../src/config.ts'
import { initRealtime, broadcastRealtime } from '../../src/realtime.ts'
import { queueMqttChange, queueMqttStatus } from '../../src/modules/mqtt/updates.ts'

test('authenticated WS batches MQTT changes, reports status and rejects missing sessions and foreign origins', { timeout: 10000 }, async () => {
  const originalQuery = db.query
  const tokenHash = createHash('sha256').update('test-token').digest('hex')
  db.query = async (_sql, values) => ({ rows: values?.[0] === tokenHash ? [{ userId: 'test-user', admin: true }] : [] })
  const server = http.createServer()
  const wss = initRealtime(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = `ws://127.0.0.1:${server.address().port}/ws`
  const sockets = []
  const open = (headers = {}) => {
    const socket = new WebSocket(url, { headers: { Origin: config.clientOrigin, ...headers } })
    sockets.push(socket)
    return socket
  }
  try {
    const socket = open({ Cookie: `${config.authCookieName}=test-token` })
    assert.deepEqual(JSON.parse(String((await once(socket, 'message'))[0])), { type: 'realtime:ready' })
    const events = []
    socket.on('message', data => events.push(JSON.parse(String(data))))
    queueMqttChange('lora/device1', 'lora/temperature/device1')
    queueMqttChange('lora/device1', 'lora/humidity/device1')
    queueMqttChange('lora/device1', 'lora/temperature/device1')
    queueMqttStatus()
    await new Promise(resolve => setTimeout(resolve, 200))
    assert.equal(events.filter(event => event.type === 'mqtt:changed').length, 1)
    assert.deepEqual(new Set(events.find(event => event.type === 'mqtt:changed').topics), new Set(['lora/device1', 'lora/temperature/device1', 'lora/humidity/device1']))
    assert.equal(events.filter(event => event.type === 'mqtt:status').length, 1)
    for (const cookie of ['', `${config.authCookieName}=expired-token`]) {
      const denied = open({ Cookie: cookie })
      const leaked = []
      denied.on('message', data => leaked.push(String(data)))
      assert.equal((await once(denied, 'close'))[0], 4001)
      broadcastRealtime({ type: 'mqtt:changed', topics: ['lora/device1'] })
      assert.deepEqual(leaked, [])
    }
    const foreign = open({ Origin: 'https://foreign.invalid', Cookie: `${config.authCookieName}=test-token` })
    foreign.on('error', () => {})
    const [, response] = await once(foreign, 'unexpected-response')
    assert.equal(response.statusCode, 401)
    response.resume()
  } finally {
    for (const socket of sockets) socket.terminate()
    for (const socket of wss.clients) socket.terminate()
    await new Promise(resolve => wss.close(resolve))
    await new Promise(resolve => server.close(resolve))
    db.query = originalQuery
    await db.end()
  }
})
