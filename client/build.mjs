import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('./', import.meta.url))
function run(label, script, args) {
  console.log(`[client build] ${label}`)
  // Buffer each phase so failed compiler diagnostics reach the Docker build log
  // together with its exit status, including on non-interactive Railway builds.
  const result = spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], {
    cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  })
  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stdout.write(result.stderr)
  if (result.error) console.error(`[client build] ${result.error.message}`)
  if (result.status !== 0) {
    console.error(`[client build] ${label} failed: exit=${result.status ?? 'none'}, signal=${result.signal ?? 'none'}`)
    process.exit(result.status ?? 1)
  }
  console.log(`[client build] ${label}: OK`)
}
const typescript = JSON.parse(readFileSync(new URL('./node_modules/typescript/package.json', import.meta.url), 'utf8'))
console.log(`[client build] Node ${process.version}; TypeScript ${typescript.version}`)
run('TypeScript check', './node_modules/typescript/bin/tsc', ['-b', '--pretty', 'false', '--verbose'])
run('Vite bundle', './node_modules/vite/bin/vite.js', ['build'])
