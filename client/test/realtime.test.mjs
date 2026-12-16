import assert from 'node:assert/strict'
import test from 'node:test'
import ts from '../node_modules/typescript/lib/typescript.js'
import { readFile } from 'node:fs/promises'

// Run the actual client module with controlled browser timers/handshakes.
const source = await readFile(new URL('../src/shared/api/http.ts', import.meta.url), 'utf8')
const javascript = ts.transpileModule(source.replaceAll('import.meta.env', '({ VITE_API_URL: "http://localhost:4000/api", PROD: false })'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
function harness() {
  const timers = new Map(), sockets = []
  let nextTimer = 0
  class Socket extends EventTarget {
    static CONNECTING = 0; static OPEN = 1; static CLOSED = 3
    readyState = 0; closes = 0
    constructor(url) { super(); this.url = url; sockets.push(this) }
    close() { assert.equal(this.readyState, Socket.OPEN, 'must not abort connecting handshake'); this.closes++; this.readyState = 3; this.dispatchEvent(new Event('close')) }
    open() { this.readyState = 1; this.dispatchEvent(new Event('open')) }
    disconnect() { this.readyState = 3; this.dispatchEvent(new Event('close')) }
    message(data) { this.dispatchEvent(new MessageEvent('message', { data })) }
  }
  const window = { location: { origin: 'http://localhost:5173' }, setTimeout(callback, delay) { const id=++nextTimer; timers.set(id,{callback,delay}); return id }, clearTimeout(id) { timers.delete(id) } }
  const exports = {}
  new Function('exports', 'window', 'WebSocket', javascript)(exports, window, Socket)
  const tick = () => { const pending=[...timers.values()]; timers.clear(); for(const t of pending)t.callback() }
  return { connect: exports.connectRealtime, timers, sockets, tick }
}

test('StrictMode cleanup before effect settles does not create an aborted connection', () => {
  const h=harness(); const stop=h.connect(()=>{}); stop(); h.tick(); assert.equal(h.sockets.length,0)
  const active=h.connect(()=>{}); h.tick(); assert.equal(h.sockets.length,1); h.sockets[0].open(); active(); assert.equal(h.sockets[0].closes,1)
})
test('cleanup during slow handshake waits for open and never delivers stale events or reconnects', () => {
  const h=harness(); let messages=0; const stop=h.connect(()=>messages++); h.tick()
  const socket=h.sockets[0]; stop(); stop(); assert.equal(socket.closes,0)
  socket.message('{"type":"repairs:changed"}'); socket.open()
  assert.equal(messages,0); assert.equal(socket.closes,1); assert.equal(h.timers.size,0)
})
test('unexpected disconnect reconnects with bounded backoff and stops after unsubscribe', () => {
  const h=harness(); const stop=h.connect(()=>{}); h.tick(); h.sockets[0].disconnect()
  assert.equal([...h.timers.values()][0].delay,1500); h.tick(); h.sockets[1].disconnect()
  assert.equal([...h.timers.values()][0].delay,3000); h.tick(); h.sockets[2].open(); h.sockets[2].disconnect()
  assert.equal([...h.timers.values()][0].delay,1500); stop(); h.tick(); assert.equal(h.sockets.length,3)
})
test('active subscribers receive valid events and ignore malformed messages', () => {
  const h=harness(); const received=[]; const stop=h.connect(e=>received.push(e)); h.tick(); h.sockets[0].open()
  h.sockets[0].message('invalid'); h.sockets[0].message('{"type":"repairs:changed"}')
  assert.deepEqual(received,[{type:'repairs:changed'}]); stop()
})
