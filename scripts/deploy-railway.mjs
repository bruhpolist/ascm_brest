import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const dryRun = process.argv.includes('--dry-run')
const cli = ['--yes', '@railway/cli@5.71.0']
function railway(args, { json = false, input, allowFailure = false } = {}) {
  if (dryRun) { console.log(`railway ${args.join(' ')}${input ? ' < [hidden value]' : ''}`); return null }
  const result = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', [...cli, ...args], {
    cwd: root, input, encoding: 'utf8', shell: false, stdio: input !== undefined || json || allowFailure ? ['pipe','pipe','pipe'] : 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    if (allowFailure) return { error: result.stderr || result.stdout || 'Railway CLI failed' }
    if (args[0] === 'up') throw new Error('Railway: сборка или запуск приложения завершились ошибкой. Причина — в Build/Deploy Logs выше; это сообщение само по себе не означает ошибку авторизации.')
    // Variable commands can contain credentials in a provider error: never echo them.
    throw new Error(`Railway: команда ${args[0]} завершилась ошибкой. Проверьте авторизацию и состояние проекта в Railway.`)
  }
  return json ? JSON.parse(result.stdout) : null
}
function nodes(value) { return value?.edges?.map(edge => edge.node) ?? [] }
function hasMount(value, serviceId) {
  if (!value || typeof value !== 'object') return false
  if (value.mountPath === '/data' && (!value.serviceId || value.serviceId === serviceId)) return true
  return Object.values(value).some(child => Array.isArray(child) ? child.some(v => hasMount(v, serviceId)) : hasMount(child, serviceId))
}
function hasPublicDomain(value) {
  if (typeof value === 'string') return value.endsWith('.up.railway.app')
  return value && typeof value === 'object' && Object.values(value).some(hasPublicDomain)
}
const allowed = /^(MQTT_(HOST|PORT|PROTOCOL|USER|PASSWORD|TOPIC|ENABLED|RECONNECT_MS|CONNECT_TIMEOUT_MS|MAX_PAYLOAD_BYTES)|STAND_(IP|PORT|PROTOCOL|NAME|PASS)|OPENROUTER_(API_KEY|BASE_URL|MODEL|FALLBACK_MODELS|TIMEOUT_MS|APP_NAME)|OPEN_ROUTER_API_KEY|TRELLO_(API_KEY|SECRET|TOKEN))$/
const values = {}
// Only integration variables; local database addresses, cookies and VITE secrets never leave the machine.
for (const path of ['.env', '.env.local', 'server/.env.local', '.env.railway']) {
  if (existsSync(new URL(path, new URL('../', import.meta.url)))) {
    const parsed = parseEnv(readFileSync(new URL(path, new URL('../', import.meta.url)), 'utf8'))
    for (const [key, value] of Object.entries(parsed)) if (allowed.test(key) && value) values[key] = value
    const aiKey = parsed.OPENROUTER_API_KEY ?? parsed.OPEN_ROUTER_API_KEY ?? (path === 'server/.env.local' ? parsed.API_KEY ?? parsed.api_key : undefined)
    if (aiKey) values.OPENROUTER_API_KEY = aiKey
  }
}
for (const [key, value] of Object.entries(process.env)) if (allowed.test(key) && value) values[key] = value
const processAiKey = process.env.OPENROUTER_API_KEY ?? process.env.OPEN_ROUTER_API_KEY
if (processAiKey) values.OPENROUTER_API_KEY = processAiKey
const settingsFile = new URL('../.env.railway', import.meta.url)
const settings = existsSync(settingsFile) ? parseEnv(readFileSync(settingsFile, 'utf8')) : {}
const projectName = process.env.RAILWAY_PROJECT_NAME ?? settings.RAILWAY_PROJECT_NAME ?? 'ascm-stand'
const workspace = process.env.RAILWAY_WORKSPACE ?? settings.RAILWAY_WORKSPACE

try {
  const initialPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? settings.BOOTSTRAP_ADMIN_PASSWORD
  if (initialPassword && (Buffer.byteLength(initialPassword) < 16 || Buffer.byteLength(initialPassword) > 72)) throw new Error('BOOTSTRAP_ADMIN_PASSWORD должен занимать 16–72 байта UTF-8.')
  if (!dryRun) {
    const identity = railway(['whoami'], { allowFailure: true })
    if (identity?.error) {
      if (!process.stdin.isTTY) throw new Error('Сначала выполните npx @railway/cli@5.71.0 login, затем повторите npm run deploy:railway.')
      railway(['login'])
    }
  }
  let status = railway(['status', '--json'], { json: true, allowFailure: true })
  if (dryRun || status?.error) {
    if (!dryRun && !/no linked project|not linked|link a project/i.test(status.error)) throw new Error('Не удалось проверить связь с Railway. Выполните npx @railway/cli@5.71.0 login и повторите запуск.')
    railway(['init', '--name', projectName, ...(workspace ? ['--workspace', workspace] : [])])
    status = railway(['status', '--json'], { json: true })
  }
  const stateDirectory = new URL('../.railway/', import.meta.url)
  const stateFile = new URL(`credentials-${status?.id ?? 'dry-run'}.json`, stateDirectory)
  let credentials
  if (!dryRun) {
    mkdirSync(stateDirectory, { recursive: true, mode: 0o700 })
    credentials = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {
      email: process.env.BOOTSTRAP_ADMIN_EMAIL ?? settings.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@ascm.local',
      password: process.env.BOOTSTRAP_ADMIN_PASSWORD ?? settings.BOOTSTRAP_ADMIN_PASSWORD ?? `${randomBytes(24).toString('base64url')}Aa1!`,
    }
    writeFileSync(stateFile, JSON.stringify(credentials, null, 2), { mode: 0o600 })
  }
  const services = nodes(status?.services)
  if (!services.some(service => service.name === 'Postgres')) railway(['add', '--database', 'postgres'])
  if (!services.some(service => service.name === 'web')) railway(['add', '--service', 'web'])
  status = railway(['status', '--json'], { json: true })
  const web = nodes(status?.services).find(service => service.name === 'web')
  if (!dryRun && !web) throw new Error('Сервис web не найден после создания. Проверьте railway status.')
  const volumes = railway(['volume', '--service', web?.id ?? 'web', 'list', '--json'], { json: true })
  if (!hasMount(volumes, web?.id)) railway(['volume', '--service', web?.id ?? 'web', 'add', '--mount-path', '/data'])
  console.log('Настраиваем серверные переменные и ссылки на PostgreSQL…')
  const variables = {
    NODE_ENV: 'production', PORT: '8080', SERVE_CLIENT: 'true', SEED_DEMO_DATA: 'false', AUTH_COOKIE_SECURE: 'true',
    DATABASE_URL: '${{Postgres.DATABASE_URL}}', CLIENT_ORIGIN: 'https://${{RAILWAY_PUBLIC_DOMAIN}}',
    OPENROUTER_SITE_URL: 'https://${{RAILWAY_PUBLIC_DOMAIN}}', RESERVES_DIR: '/data/reserves', MQTT_LOG_MESSAGES: 'false',
    ...values, BOOTSTRAP_ADMIN_EMAIL: credentials?.email ?? '[generated]', BOOTSTRAP_ADMIN_PASSWORD: credentials?.password ?? '[generated]',
  }
  for (const [key, value] of Object.entries(variables)) railway(['variable', 'set', key, '--stdin', '--skip-deploys', '--service', 'web'], { input: value })
  const domains = railway(['domain', 'list', '--service', 'web', '--json'], { json: true })
  if (!hasPublicDomain(domains)) railway(['domain', '--service', 'web', '--port', '8080'])
  railway(['up', '--service', 'web'])
  console.log(dryRun ? 'План проверен: изменения в Railway не выполнялись.' : `Развёртывание завершено. Первый вход: .railway/credentials-${status.id}.json (не добавляйте этот файл в Git).`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
