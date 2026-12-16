import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, rmSync, readdirSync, chmodSync } from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const branch = process.argv[2]
const dryRun = process.argv.includes('--dry-run')
const prepareOnly = process.argv.includes('--prepare-only')
if (!['main', 'stand'].includes(branch)) {
  console.error('Использование: npm run deploy:main | npm run deploy:stand [-- --dry-run]')
  process.exit(1)
}
const projectName = `ascm-${branch}`
const stateDirectory = path.join(root, '.railway')
const stateFile = path.join(stateDirectory, `target-${branch}.json`)
const nodes = value => Array.isArray(value) ? value : value?.edges?.map(edge => edge.node) ?? []
function command(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options })
  if (result.error) throw new Error(`Не удалось запустить ${path.basename(command)}: ${result.error.code}`)
  return result
}
function git(args) {
  const result = command('git', args)
  if (result.status !== 0) throw new Error(`Git: ${args[0]} завершился с ошибкой`)
  return result.stdout.trim()
}
const cliVersion = '5.71.0'
function cliCommand(args) {
  if (process.env.RAILWAY_CLI_PATH) {
    const cli = process.env.RAILWAY_CLI_PATH
    return cli.endsWith('.js') ? [process.execPath, [cli, ...args]] : [cli, args]
  }
  // Node invokes npx directly: works in CMD/PowerShell without shell quoting or .cmd spawning.
  const npmCli = process.env.npm_execpath
  const npxCli = npmCli && path.join(path.dirname(npmCli), 'npx-cli.js')
  if (!npxCli || !existsSync(npxCli)) throw new Error('Запустите через npm run deploy:main / npm run deploy:stand')
  return [process.execPath, [npxCli, '--yes', `@railway/cli@${cliVersion}`, ...args]]
}

function prepareCli() {
  if (process.env.RAILWAY_CLI_PATH) return
  for (const entry of (process.env.PATH ?? '').split(path.delimiter)) {
    const candidate = path.resolve(entry, '../@railway/cli/bin/railway.js')
    const manifest = path.resolve(entry, '../@railway/cli/package.json')
    if (existsSync(candidate) && existsSync(manifest) && JSON.parse(readFileSync(manifest, 'utf8')).version === cliVersion) {
      process.env.RAILWAY_CLI_PATH = candidate
      return
    }
  }
  if (process.env.ASCM_RAILWAY_BOOTSTRAPPED === 'true') throw new Error('Не удалось найти установленный Railway CLI в PATH')
  const npmCli = process.env.npm_execpath
  const npxCli = npmCli && path.join(path.dirname(npmCli), 'npx-cli.js')
  if (!npxCli || !existsSync(npxCli)) throw new Error('Запустите через npm run deploy:main / npm run deploy:stand')
  // Prepare npx once, then invoke Railway directly. Repeated npx invocations
  // must not consume the secret stdin intended for `variable set --stdin`.
  const result = command(process.execPath, [npxCli, '--yes', '--package', `@railway/cli@${cliVersion}`, '--', process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)], {
    stdio: 'inherit', env: { ...process.env, ASCM_RAILWAY_BOOTSTRAPPED: 'true' },
  })
  process.exit(result.status ?? 1)
}
let directory
function railway(args, { json = false, input, allowFailure = false, visible = false } = {}) {
  const [exe, fullArgs] = cliCommand(args)
  const result = command(exe, fullArgs, { cwd: directory, input, timeout: 300_000, stdio: visible ? 'inherit' : ['pipe', 'pipe', 'pipe'] })
  if (result.status !== 0) {
    if (allowFailure) return null
    // Never echo provider errors from commands that carry secret stdin.
    if (input === undefined && result.stderr) process.stderr.write(result.stderr)
    throw new Error(`Railway: ${args[0]} не выполнена (код ${result.status ?? 'signal'}).`)
  }
  if (json) {
    try { return JSON.parse(result.stdout) }
    catch { throw new Error(`Railway: ${args[0]} вернула невалидный JSON`) }
  }
  return result.stdout
}
const supportFiles = [
  'Dockerfile', '.dockerignore', '.railwayignore', 'railway.json', 'client/build.mjs',
  'client/package.json', 'client/src/shared/api/http.ts', 'server/src/config.ts',
  'server/src/index.ts', 'server/src/static-client.ts', 'server/src/bootstrap-admin.ts',
  'server/src/db.ts', 'server/src/migrations.ts', 'server/src/schema.ts',
  'server/src/modules/index.ts', 'server/src/routes/legacy-router.ts',
]
export function deploymentExcluded(relative) {
  const parts = relative.split(/[\\/]/)
  return parts.some(x => ['.git', '.railway', '.agents', '.codex', '.aws', 'node_modules', 'dist', 'artifacts', '.DS_Store'].includes(x) || x.startsWith('.env') || x.endsWith('.local') || x.endsWith('.log')) || /^(server\/)?reserves(\/|$)/.test(parts.join('/'))
}
function prune(current, relative = '') {
  for (const entry of readdirSync(current, { withFileTypes: true })) {
    const child = path.join(current, entry.name)
    const rel = relative ? relative + '/' + entry.name : entry.name
    if (deploymentExcluded(rel)) rmSync(child, { recursive: true, force: true })
    else if (entry.isDirectory()) prune(child, rel)
  }
}
function saveState(value) {
  mkdirSync(stateDirectory, { recursive: true, mode: 0o700 })
  writeFileSync(stateFile, JSON.stringify(value, null, 2), { mode: 0o600 })
  chmodSync(stateFile, 0o600)
}
function includesValue(value, predicate) {
  if (!value || typeof value !== 'object') return false
  return predicate(value) || Object.values(value).some(child => includesValue(child, predicate))
}
function publicDomain(value) {
  if (typeof value === 'string' && /^[a-z0-9.-]+\.up\.railway\.app$/.test(value)) return value
  if (value && typeof value === 'object') for (const child of Object.values(value)) { const found = publicDomain(child); if (found) return found }
  return null
}
function preserveResponseDescriptions(source) {
  // Older stand specs put an explicit description before ...json(schema).
  // Keep that description last when json() gains a default description.
  const pattern = /\{\s*description:\s*('[^']*'),\s*\.\.\.json\(/g
  let match
  while ((match = pattern.exec(source))) {
    const call = source.indexOf('json(', match.index)
    let depth = 1, quote = null, end = call + 5
    for (; end < source.length && depth; end++) {
      const character = source[end]
      if (quote) {
        if (character === '\\') end++
        else if (character === quote) quote = null
      } else if (["'", '"', '`'].includes(character)) quote = character
      else if (character === '(') depth++
      else if (character === ')') depth--
    }
    let closing = end
    while (/\s/.test(source[closing] ?? '')) closing++
    if (depth || source[closing] !== '}') throw new Error('Не удалось нормализовать описание Swagger-ответа')
    const replacement = `{ ...${source.slice(call, end)}, description: ${match[1]} }`
    source = source.slice(0, match.index) + replacement + source.slice(closing + 1)
    pattern.lastIndex = match.index + replacement.length
  }
  return source
}
function integrations() {
  const ai = /^(CLOUDFLARE_(ACCOUNT_ID|APP_ID|API_TOKEN|MODEL|TIMEOUT_MS)|OPENROUTER_(API_KEY|MODEL|TIMEOUT_MS)|ANALYTICS_AI_SCHEDULE_ENABLED)$/
  const mqtt = /^(MQTT_(HOST|PORT|PROTOCOL|USER|PASSWORD|TOPIC|ENABLED|RECONNECT_MS|CONNECT_TIMEOUT_MS|MAX_PAYLOAD_BYTES)|STAND_(IP|PORT|PROTOCOL|NAME|PASS))$/
  const values = {}
  const sources = ['client/.env.local', '.env', '.env.local', 'server/.env.local', '.env.railway', `.env.railway.${branch}`].filter(p => existsSync(path.join(root, p))).map(p => ({ file: p, values: parseEnv(readFileSync(path.join(root, p), 'utf8')) }))
  sources.push({ file: 'process', values: process.env })
  for (const source of sources) {
    for (const [key, value] of Object.entries(source.values)) if (value && (ai.test(key) || (branch === 'stand' && mqtt.test(key)))) values[key] = value
    const openrouterKey = source.values.OPENROUTER_API_KEY ?? source.values.API_KEY
    if (openrouterKey) values.OPENROUTER_API_KEY = openrouterKey
    const accountId = source.values.CLOUDFLARE_ACCOUNT_ID ?? source.values.CLOUDFLARE_APP_ID
    if (accountId) values.CLOUDFLARE_ACCOUNT_ID = accountId
  }
  return values
}
async function verifyHttp(domain) {
  const origin = `https://${domain}`
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      const response = await fetch(origin + '/health/db', { signal: AbortSignal.timeout(10000) })
      if (response.ok && (await response.json()).status === 'ok') {
        const page = await fetch(origin, { signal: AbortSignal.timeout(10000) })
        if (!page.ok || !(await page.text()).includes('<div id="root">')) throw new Error('SPA не доступна')
        const api = await fetch(origin + '/api/docs/openapi.json', { signal: AbortSignal.timeout(10000) })
        if (!api.ok || !(await api.json()).openapi) throw new Error('OpenAPI не доступен')
        const missing = await fetch(origin + '/api/not-a-real-route', { signal: AbortSignal.timeout(10000) })
        if (![401, 404].includes(missing.status) || !(missing.headers.get('content-type') ?? '').includes('application/json')) throw new Error('API fallback неверен')
        return origin
      }
    } catch { /* Domain propagation can take a short time after deployment. */ }
    await new Promise(resolve => setTimeout(resolve, 5000))
  }
  throw new Error('Публичные HTTP/SPA/API проверки не прошли; deployment сохранён для диагностики.')
}

try {
  const revision = git(['rev-parse', `refs/heads/${branch}`])
  const active = git(['branch', '--show-current'])
  if (dryRun) {
    console.log(JSON.stringify({ branch, revision, projectName, isolatedDatabase: true, service: 'web', environment: 'production', source: active === branch ? 'branch + tracked working changes + deployment files' : 'committed branch snapshot', port: 8080, healthcheck: '/health/db', upload: 'isolated snapshot, no env/credentials/backups', cliVersion, writes: false }, null, 2))
    process.exit(0)
  }
  if (!prepareOnly) prepareCli()
  directory = mkdtempSync(path.join(tmpdir(), `ascm-railway-${branch}-`))
  const archive = path.join(directory, 'source.tar')
  git(['archive', '--format=tar', '--output', archive, revision])
  const extraction = command('tar', ['-xf', archive, '-C', directory])
  if (extraction.status !== 0) throw new Error('Не удалось извлечь снимок ветки; требуется tar')
  rmSync(archive)
  if (active === branch) {
    const changed = git(['diff', '--name-only', '--no-renames', '-z', 'HEAD']).split('\0').filter(Boolean)
    const overlay = new Set([...changed, ...(branch === 'main' ? supportFiles : [])])
    for (const relative of overlay) {
      if (deploymentExcluded(relative)) continue
      const source = path.join(root, relative), target = path.join(directory, relative)
      if (existsSync(source)) { mkdirSync(path.dirname(target), { recursive: true }); copyFileSync(source, target) }
      else rmSync(target, { recursive: true, force: true })
    }
  }
  prune(directory)
  // Both deployed Swagger UIs must call their own HTTPS API, not localhost.
  const openapiFile = path.join(directory, 'server/src/openapi.ts')
  let openapiSource = readFileSync(openapiFile, 'utf8')
  if (!/url:\s*['"]\/['"]/.test(openapiSource)) openapiSource = openapiSource.replace("url: 'http://localhost:4000'", "url: '/'").replace("description: 'Локальный API-сервер'", "description: 'Текущее окружение приложения'")
  openapiSource = openapiSource.replace(/ref\('([A-Za-z]+Parameter)'\)/g, "({ $ref: '#/components/parameters/$1' })")
  if (!openapiSource.includes('withCredentials: true')) openapiSource = openapiSource.replace('persistAuthorization: true', 'persistAuthorization: true,\n        withCredentials: true')
  if (!openapiSource.includes("description: 'JSON-данные'")) openapiSource = openapiSource.replace('const json = (schema: unknown) => ({', "const json = (schema: unknown) => ({\n  description: 'JSON-данные',")
  openapiSource = preserveResponseDescriptions(openapiSource)
  writeFileSync(openapiFile, openapiSource)
  const mainExpected = ['server/src/static-client.ts', 'server/src/bootstrap-admin.ts', 'Dockerfile', 'railway.json']
  for (const file of mainExpected) if (!existsSync(path.join(directory, file))) throw new Error(`В ${branch} нет ${file}. Сначала сохраните поддержку Railway в этой ветке.`)
  const mqttPresent = existsSync(path.join(directory, 'server/src/modules/mqtt/service.ts'))
  if (mqttPresent !== (branch === 'stand')) throw new Error('Снимок содержит неправильный набор модулей для ветки')
  if (prepareOnly) { console.log(JSON.stringify({ branch, revision, directory, mqttPresent, prepared: true })); directory = undefined; process.exit(0) }

  const identity = railway(['whoami', '--json'], { json: true })
  const workspaces = identity.workspaces ?? []
  if (workspaces.length !== 1 && !process.env.RAILWAY_WORKSPACE) throw new Error('Задайте RAILWAY_WORKSPACE для однозначного выбора аккаунта')
  const workspace = process.env.RAILWAY_WORKSPACE ?? workspaces[0].id
  const projects = railway(['list', '--json'], { json: true })
  const saved = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : null
  if (saved && saved.branch !== branch) throw new Error('Локальное назначение Railway относится к другой ветке')
  let project = saved ? projects.find(p => p.id === saved.projectId && !p.deletedAt) : null
  if (saved && !project) throw new Error('Закреплённый проект не доступен. Проверьте Railway; новый проект автоматически не создаётся.')
  if (!project) {
    const matching = projects.filter(p => p.name === projectName && p.workspace?.id === workspace && !p.deletedAt)
    if (matching.length > 1) throw new Error('Найдено несколько одноимённых проектов; требуется однозначная цель')
    project = matching[0]
  }
  if (project && project.name !== projectName) throw new Error('Название закреплённого проекта не совпадает с целевой веткой')
  if (!project) {
    console.log(`Создаём отдельный тестовый проект ${projectName}…`)
    railway(['init', '--name', projectName, '--workspace', workspace, '--json'], { json: true })
    project = railway(['status', '--json'], { json: true })
  }
  const envs = nodes(project.environments)
  const environment = envs.find(e => e.id === saved?.environmentId) ?? envs.find(e => e.name === 'production')
  if (!environment) throw new Error('Целевое окружение production не найдено')
  const state = { ...saved, branch, projectName, projectId: project.id, environmentId: environment.id }
  saveState(state)
  railway(['link', '--project', project.id, '--environment', environment.id, '--json'], { json: true })
  let status = railway(['status', '--json'], { json: true })
  if (!nodes(status.services).some(s => s.name === 'Postgres')) railway(['add', '--database', 'postgres', '--json'], { json: true })
  if (!nodes(status.services).some(s => s.name === 'web')) railway(['add', '--service', 'web', '--json'], { json: true })
  status = railway(['status', '--json'], { json: true })
  const web = nodes(status.services).find(s => s.name === 'web')
  if (!web) throw new Error('Не найден сервис web')
  const target = ['--service', web.id, '--environment', environment.id]
  // New Railway services no longer read legacy Config as Code. Apply the
  // non-secret runtime settings explicitly instead of relying on railway.json.
  const specification = JSON.parse(readFileSync(path.join(directory, 'railway.json'), 'utf8'))
  const currentConfig = railway(['environment', 'config', '--environment', environment.id, '--json'], { json: true })
  const region = Object.keys(currentConfig.services?.[web.id]?.deploy?.multiRegionConfig ?? {})[0]
  if (!region) throw new Error('Не удалось определить регион web для одной реплики')
  const runtime = {
    'build.builder': 'RAILPACK',
    'build.dockerfilePath': specification.build.dockerfilePath,
    'deploy.startCommand': specification.deploy.startCommand,
    'deploy.healthcheckPath': specification.deploy.healthcheckPath,
    'deploy.healthcheckTimeout': specification.deploy.healthcheckTimeout,
    'deploy.restartPolicyType': specification.deploy.restartPolicyType,
    'deploy.restartPolicyMaxRetries': specification.deploy.restartPolicyMaxRetries,
    'deploy.sleepApplication': false,
    'deploy.multiRegionConfig': { [region]: { numReplicas: 1 } },
  }
  const queryInstance = 'query WebSettings($serviceId: String!, $environmentId: String!) { serviceInstance(serviceId: $serviceId, environmentId: $environmentId) { builder dockerfilePath startCommand healthcheckPath healthcheckTimeout restartPolicyType restartPolicyMaxRetries sleepApplication numReplicas } }'
  const readInstance = () => {
    const result = railway(['api', queryInstance, '--variables', JSON.stringify({ serviceId: web.id, environmentId: environment.id }), '--compact'], { json: true })
    if (result.errors?.length || !result.data?.serviceInstance) throw new Error('Не удалось прочитать эффективные настройки Railway')
    return result.data.serviceInstance
  }
  const input = Object.fromEntries(Object.entries(runtime).map(([key, value]) => [key.split('.').at(-1), value]))
  const effective = readInstance()
  const needsRuntimeUpdate = Object.entries(input).some(([property, value]) => property === 'multiRegionConfig'
    ? JSON.stringify(currentConfig.services?.[web.id]?.deploy?.multiRegionConfig) !== JSON.stringify(value)
    : JSON.stringify(effective[property]) !== JSON.stringify(value))
  if (needsRuntimeUpdate) {
    const query = 'mutation ConfigureWeb($serviceId: String!, $environmentId: String!, $input: ServiceInstanceUpdateInput!) { serviceInstanceUpdate(serviceId: $serviceId, environmentId: $environmentId, input: $input) }'
    const result = railway(['api', query, '--variables', JSON.stringify({ serviceId: web.id, environmentId: environment.id, input }), '--compact'], { json: true })
    if (result.errors?.length || result.data?.serviceInstanceUpdate !== true) throw new Error('Railway не подтвердил изменение настроек сервиса')
  }
  const confirmed = readInstance()
  for (const property of ['dockerfilePath', 'startCommand', 'healthcheckPath', 'healthcheckTimeout', 'restartPolicyType', 'restartPolicyMaxRetries']) {
    if (confirmed[property] !== input[property]) throw new Error(`Railway не применил настройку ${property}`)
  }
  if (confirmed.sleepApplication === true) throw new Error('Railway не отключил засыпание workers')
  rmSync(path.join(directory, 'railway.json'))
  const volumes = railway(['volume', ...target, 'list', '--json'], { json: true })
  if (!includesValue(volumes, value => value.mountPath === '/data' && (!value.serviceId || value.serviceId === web.id))) railway(['volume', ...target, 'add', '--mount-path', '/data', '--json'], { json: true })
  const existingVariables = railway(['variable', 'list', ...target, '--json'], { json: true })
  const preserveExistingDatabase = !saved?.databaseUrlReference && Boolean(existingVariables.DATABASE_URL)
  const credentialsFile = path.join(stateDirectory, `credentials-${project.id}.json`)
  const credentials = existsSync(credentialsFile) ? JSON.parse(readFileSync(credentialsFile, 'utf8')) : {
    email: existingVariables.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@ascm.local',
    password: existingVariables.BOOTSTRAP_ADMIN_PASSWORD ?? `${randomBytes(24).toString('base64url')}Aa1!`,
  }
  writeFileSync(credentialsFile, JSON.stringify(credentials, null, 2), { mode: 0o600 }); chmodSync(credentialsFile, 0o600)
  const values = {
    NODE_ENV: 'production', PORT: '8080', CLOUDFLARE_TIMEOUT_MS: '600000', SERVE_CLIENT: 'true', SEED_DEMO_DATA: 'false', AUTH_COOKIE_SECURE: 'true',
    DATABASE_URL: saved?.databaseUrlReference ?? '${{Postgres.DATABASE_URL}}', CLIENT_ORIGIN: 'https://${{RAILWAY_PUBLIC_DOMAIN}}',
    RESERVES_DIR: '/data/reserves', APP_BRANCH: branch, APP_REVISION: revision, MQTT_LOG_MESSAGES: 'false', ...integrations(),
    BOOTSTRAP_ADMIN_EMAIL: credentials.email, BOOTSTRAP_ADMIN_PASSWORD: credentials.password,
  }
  if (branch === 'main') values.MQTT_ENABLED = 'false'
  console.log(`Настраиваем ${projectName}/production/web: отдельная PostgreSQL, HTTPS, cookie и volume…`)
  for (const [key, value] of Object.entries(values)) {
    if (key === 'DATABASE_URL' && preserveExistingDatabase) continue
    railway(['variable', 'set', key, '--stdin', '--skip-deploys', ...target], { input: value })
  }
  let domains = railway(['domain', 'list', ...target, '--json'], { json: true })
  if (!publicDomain(domains)) { railway(['domain', ...target, '--port', '8080', '--json'], { json: true }); domains = railway(['domain', 'list', ...target, '--json'], { json: true }) }
  const domain = publicDomain(domains)
  if (!domain) throw new Error('Публичный домен не назначен')
  console.log(`Загрузка ${branch} (${revision.slice(0, 7)}) → ${projectName}; ожидаемый адрес https://${domain}`)
  const previous = railway(['deployment', 'list', '--project', project.id, ...target, '--limit', '20', '--json'], { json: true })
  const previousIds = new Set((Array.isArray(previous) ? previous : nodes(previous)).map(d => d.id))
  railway(['up', directory, '--path-as-root', '--project', project.id, ...target, '--detach', '--message', `${branch} ${revision.slice(0, 12)}`], { visible: true })
  const started = Date.now()
  let deployment
  while (Date.now() - started < 30 * 60 * 1000) {
    const deployments = railway(['deployment', 'list', '--project', project.id, ...target, '--limit', '20', '--json'], { json: true })
    deployment = (Array.isArray(deployments) ? deployments : nodes(deployments)).find(d => !previousIds.has(d.id))
    if (!deployment) {
      console.log(`${branch}: ожидаем регистрацию нового deployment…`)
      await new Promise(resolve => setTimeout(resolve, 5000))
      continue
    }
    console.log(`${branch}: ${deployment.status} · ${deployment.id}`)
    if (['SUCCESS', 'ACTIVE'].includes(deployment.status)) break
    if (['FAILED', 'CRASHED', 'REMOVED', 'SKIPPED'].includes(deployment.status)) throw new Error(`Deployment ${deployment.id}: ${deployment.status}. Проверьте Railway Build/Deploy Logs.`)
    await new Promise(resolve => setTimeout(resolve, 15000))
  }
  if (!deployment || !['SUCCESS', 'ACTIVE'].includes(deployment.status)) throw new Error('Истекло время ожидания deployment')
  const origin = await verifyHttp(domain)
  saveState({ ...state, serviceId: web.id, deploymentId: deployment.id, origin, revision, deployedAt: new Date().toISOString() })
  console.log(`Готово: ${origin}\nПроверены /, /health/db, OpenAPI и JSON-граница API.\nПервый вход: .railway/credentials-${project.id}.json (пароль не выводится).`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  if (directory) rmSync(directory, { recursive: true, force: true })
}
