import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { test } from 'node:test'

test('commands pin each branch to a different project and dry-run has no secret values or Railway writes', () => {
  for (const branch of ['main', 'stand']) {
    const result = spawnSync(process.execPath, ['scripts/deploy-railway.mjs', branch, '--dry-run'], { encoding: 'utf8', env: { ...process.env, OPENROUTER_API_KEY: 'synthetic-private-key', DATABASE_URL: 'postgres://synthetic-private-db' } })
    assert.equal(result.status, 0, result.stderr)
    const plan = JSON.parse(result.stdout)
    assert.equal(plan.branch, branch); assert.equal(plan.projectName, `ascm-${branch}`)
    assert.equal(plan.isolatedDatabase, true); assert.equal(plan.writes, false)
    assert(!result.stdout.includes('synthetic-private'))
  }
})

test('isolated snapshots include the target branch and exclude env, backups and deployment credentials', () => {
  for (const branch of ['main', 'stand']) {
    const result = spawnSync(process.execPath, ['scripts/deploy-railway.mjs', branch, '--prepare-only'], { encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    const snapshot = JSON.parse(result.stdout)
    try {
      assert.equal(snapshot.mqttPresent, branch === 'stand')
      assert(existsSync(path.join(snapshot.directory, 'client/src/pages/reserves/ui/reserves-page.tsx')))
      assert(existsSync(path.join(snapshot.directory, 'server/src/static-client.ts')))
      for (const excluded of ['.env.example', '.env.local', '.railway', 'server/.env.local', 'server/reserves', 'node_modules']) assert(!existsSync(path.join(snapshot.directory, excluded)), excluded)
      const router = readFileSync(path.join(snapshot.directory, 'client/src/app/router/app-router.tsx'), 'utf8')
      assert.equal(router.includes('mqtt-telemetry'), branch === 'stand')
    } finally { rmSync(snapshot.directory, { recursive: true, force: true }) }
  }
})

test('deployment exclusions preserve business pages while excluding runtime reserves', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'ascm-ignore-'))
  try {
    assert.equal(spawnSync('git', ['init', '--quiet', directory]).status, 0)
    for (const file of ['.dockerignore', '.railwayignore']) {
      writeFileSync(path.join(directory, '.gitignore'), readFileSync(file))
      for (const [candidate, excluded] of [
        ['client/src/pages/reserves/ui/reserves-page.tsx', false],
        ['server/reserves/2026/backup.json', true], ['reserves/2026/backup.json', true],
        ['.railway/credentials.json', true], ['server/.env.local', true],
      ]) {
        const result = spawnSync('git', ['-c', 'core.excludesFile=/dev/null', 'check-ignore', '--no-index', candidate], { cwd: directory, encoding: 'utf8' })
        assert.equal(result.status, excluded ? 0 : 1, `${file}: ${candidate}: ${result.stderr}`)
      }
    }
  } finally { rmSync(directory, { recursive: true, force: true }) }
})
