import assert from 'node:assert/strict'
import { test } from 'node:test'
import net from 'node:net'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { decodeMessage, saveSample } from '../../src/modules/mqtt/message.ts'
import { isDecodedTopic } from '../../src/modules/mqtt/topics.ts'

// Минимальный локальный брокер для проверки MQTT-протокола без внешнего стенда.
async function broker(onSubscribe, reject = false) {
  const sockets = new Set()
  let connections = 0
  const server = net.createServer((socket) => {
    connections++
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    let buffered = Buffer.alloc(0)
    socket.on('data', (chunk) => {
      buffered = Buffer.concat([buffered, chunk])
      while (buffered.length >= 2) {
        let size = 0, multiplier = 1, offset = 1, digit
        do {
          if (offset >= buffered.length) return
          digit = buffered[offset++]
          size += (digit & 127) * multiplier
          multiplier *= 128
        } while (digit & 128)
        if (buffered.length < offset + size) return
        const type = buffered[0] >> 4
        const body = buffered.subarray(offset, offset + size)
        buffered = buffered.subarray(offset + size)
        if (type === 1) socket.write(Buffer.from([0x20, 2, 0, 0]))
        if (type === 8) {
          assert.equal(body.subarray(4, body.length - 1).toString(), '#')
          socket.write(Buffer.from([0x90, 3, body[0], body[1], reject ? 128 : 0]))
          if (!reject) onSubscribe(socket, connections)
        }
        if (type === 12) socket.write(Buffer.from([0xd0, 0]))
      }
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return {
    port: server.address().port,
    async close() { for (const socket of sockets) socket.destroy(); await new Promise((resolve) => server.close(resolve)) },
  }
}
function publish(socket, topicName = 'stand/device1/decoded') {
  const topic = Buffer.from(topicName)
  const payload = Buffer.from('{"voltage":220}')
  const body = Buffer.concat([Buffer.from([0, topic.length]), topic, payload])
  socket.write(Buffer.concat([Buffer.from([0x31, body.length]), body]))
}

function capture(port, path) {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/modules/mqtt/capture.ts'], {
    cwd: new URL('../../', import.meta.url),
    env: { ...process.env, DOTENV_CONFIG_PATH: '/dev/null', MQTT_HOST: '127.0.0.1', MQTT_PORT: String(port),
      MQTT_PROTOCOL: 'mqtt', MQTT_SAMPLE_PATH: path, MQTT_TOPIC: '#', MQTT_CAPTURE_TIMEOUT_MS: '2000' },
    stdio: 'pipe',
  })
  child.stdout.resume(); child.stderr.resume()
  return once(child, 'exit')
}

test('JSON, plain text, invalid UTF-8 and empty payload retain source data', () => {
  const packet = { qos: 1, retain: true }
  assert.deepEqual(decodeMessage('a', Buffer.from('{"value":5}'), packet).parsedPayload, { value: 5 })
  assert.equal(decodeMessage('a', Buffer.from('online'), packet).rawPayload, 'online')
  assert.equal(decodeMessage('a', Buffer.from('online'), packet).parsedPayload, null)
  const binary = decodeMessage('a', Buffer.from([255, 0, 128]), packet)
  assert.equal(binary.encoding, 'base64')
  assert.deepEqual(Buffer.from(binary.rawPayload, binary.encoding), Buffer.from([255, 0, 128]))
  assert.equal(decodeMessage('a', Buffer.alloc(0), packet).rawPayload, '')
})

test('atomic JSON sample is readable and private', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mqtt-test-'))
  try {
    const path = join(dir, 'sample.json')
    await saveSample(path, { value: 1 })
    await saveSample(path, { value: 2 })
    assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), { value: 2 })
    assert.equal((await stat(path)).mode & 0o777, 0o600)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('capture ignores other topics and saves only decoded MQTT packets', { timeout: 10000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mqtt-test-'))
  const instance = await broker((socket) => {
    publish(socket, 'stand/device1')
    publish(socket, 'stand/device1/decoded_raw')
    publish(socket)
  })
  try {
    const path = join(dir, 'sample.json')
    assert.equal((await capture(instance.port, path))[0], 0)
    const message = JSON.parse(await readFile(path, 'utf8'))
    assert.equal(message.topic, 'stand/device1/decoded')
    assert.deepEqual(message.parsedPayload, { voltage: 220 })
    assert.equal(message.retained, true)
  } finally { await instance.close(); await rm(dir, { recursive: true, force: true }) }
})

test('denied subscription produces a diagnostic, not a fabricated message', { timeout: 10000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mqtt-test-'))
  const instance = await broker(() => {}, true)
  try {
    const path = join(dir, 'failure.json')
    assert.equal((await capture(instance.port, path))[0], 1)
    assert.equal(JSON.parse(await readFile(path, 'utf8')).captured, false)
  } finally { await instance.close(); await rm(dir, { recursive: true, force: true }) }
})

test('worker reconnects, resubscribes and persists only decoded messages', { timeout: 10000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mqtt-test-'))
  let resolveStored
  const stored = new Promise((resolve) => { resolveStored = resolve })
  const instance = await broker((socket, count) => {
    if (count === 1) socket.destroy()
    else {
      publish(socket, 'stand/device1')
      publish(socket, 'stand/device1/decoded_raw')
      publish(socket)
    }
  })
  Object.assign(process.env, { DOTENV_CONFIG_PATH: '/dev/null', MQTT_HOST: '127.0.0.1', MQTT_PORT: String(instance.port),
    MQTT_PROTOCOL: 'mqtt', MQTT_TOPIC: '#', MQTT_RECONNECT_MS: '50', MQTT_LOG_MESSAGES: 'false',
    MQTT_SAMPLE_PATH: join(dir, 'sample.json') })
  const { db } = await import('../../src/db.ts')
  const originalQuery = db.query
  db.query = async (sql, values) => {
    assert.match(sql, /insert into mqtt_messages/)
    assert.equal(values[0], 'stand/device1/decoded')
    assert.equal(values[3], '{"voltage":220}')
    resolveStored()
    return { rows: [] }
  }
  const { startMqttService, stopMqttService, getMqttStatus } = await import('../../src/modules/mqtt/service.ts')
  try {
    startMqttService()
    await stored
    assert.equal(getMqttStatus().connected, true)
    assert.equal(getMqttStatus().subscribed, true)
  } finally {
    await stopMqttService()
    db.query = originalQuery
    await db.end()
    await instance.close()
    await rm(dir, { recursive: true, force: true })
  }
})

test('decoded must be a complete, case-sensitive topic level', () => {
  for (const topic of ['decoded', '/decoded', '/decoded/', 'a/decoded', 'a/decoded/b', 'a/b/decoded/c']) {
    assert.equal(isDecodedTopic(topic), true, topic)
  }
  for (const topic of ['', '/lora', 'decoded_raw', 'a/undecoded', 'a/decoded2', 'a/Decoded', 'a/DECODED']) {
    assert.equal(isDecodedTopic(topic), false, topic)
  }
})
