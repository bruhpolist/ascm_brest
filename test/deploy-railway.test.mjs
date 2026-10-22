import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

test('deployment plan provisions required resources without exposing credentials or executing Railway', () => {
  const result = spawnSync(process.execPath, ['scripts/deploy-railway.mjs', '--dry-run'], {
    encoding: 'utf8', env: { ...process.env, OPENROUTER_API_KEY: 'synthetic-sensitive-ai-key', MQTT_PASSWORD: 'synthetic-sensitive-mqtt-password', DATABASE_URL: 'postgres://local-secret' },
  })
  assert.equal(result.status, 0, result.stderr)
  assert(result.stdout.includes('add --database postgres'))
  assert(result.stdout.includes('add --service web'))
  assert(result.stdout.includes('add --mount-path /data'))
  assert(result.stdout.includes('variable set OPENROUTER_API_KEY --stdin'))
  assert(result.stdout.includes('domain --service web --port 8080'))
  assert(!result.stdout.includes('synthetic-sensitive'))
  assert(!result.stdout.includes('local-secret'))
  assert(!result.stdout.includes('add --database redis'))
})
