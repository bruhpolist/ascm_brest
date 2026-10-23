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

test('deployment exclusions keep the reserves page and exclude only runtime backup folders', async () => {
  const { mkdtemp, writeFile, readFile, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const path = await import('node:path')
  const directory = await mkdtemp(path.join(tmpdir(), 'ascm-ignore-'))
  try {
    assert.equal(spawnSync('git', ['init', '--quiet', directory], { encoding: 'utf8' }).status, 0)
    for (const file of ['.dockerignore', '.railwayignore']) {
      // These rooted directory exclusions have the same meaning in Docker and
      // the Git-compatible upload matcher; verify them with Git's real matcher.
      await writeFile(path.join(directory, '.gitignore'), await readFile(new URL(`../${file}`, import.meta.url)))
      for (const [candidate, excluded] of [
        ['client/src/pages/reserves/ui/reserves-page.tsx', false],
        ['client/src/app/router/app-router.tsx', false],
        ['server/reserves/2026/backup.json', true],
        ['reserves/2026/backup.json', true],
        ['server/.env.local', true],
      ]) {
        const result = spawnSync('git', ['-c', 'core.excludesFile=/dev/null', 'check-ignore', '--no-index', candidate], { cwd: directory, encoding: 'utf8' })
        assert.equal(result.status, excluded ? 0 : 1, `${file}: ${candidate}: ${result.stderr}`)
      }
    }
  } finally { await rm(directory, { recursive: true, force: true }) }
})
