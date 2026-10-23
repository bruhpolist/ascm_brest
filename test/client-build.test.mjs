import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, copyFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

test('client compiler failures remain visible and stop bundling with the original exit code', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'ascm-build-log-'))
  try {
    await copyFile(new URL('../client/build.mjs', import.meta.url), path.join(directory, 'build.mjs'))
    await mkdir(path.join(directory, 'node_modules/typescript/bin'), { recursive: true })
    await mkdir(path.join(directory, 'node_modules/vite/bin'), { recursive: true })
    await writeFile(path.join(directory, 'node_modules/typescript/package.json'), JSON.stringify({ version: 'synthetic-test' }))
    await writeFile(path.join(directory, 'node_modules/typescript/bin/tsc'), 'process.stderr.write("error TS9999: synthetic compile failure\\n"); process.exit(2)')
    await writeFile(path.join(directory, 'node_modules/vite/bin/vite.js'), 'console.log("BUNDLE_MUST_NOT_RUN")')
    const result = spawnSync(process.execPath, [path.join(directory, 'build.mjs')], { encoding: 'utf8' })
    assert.equal(result.status, 2)
    assert(result.stdout.includes('error TS9999: synthetic compile failure'))
    assert(result.stderr.includes('TypeScript check failed: exit=2'))
    assert(!result.stdout.includes('BUNDLE_MUST_NOT_RUN'))
  } finally { await rm(directory, { recursive: true, force: true }) }
})
