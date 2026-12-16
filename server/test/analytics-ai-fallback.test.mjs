import assert from 'node:assert/strict'
import test from 'node:test'
import { config, isStatisticsAiConfigured } from '../src/config.ts'
import { requestStationAnalyses } from '../src/modules/analytics/ai-statistics.ts'

const input = (count = 1) => ({
  generatedAt: '2026-12-16T08:00:00Z', periodStart: '2026-12-15', periodEnd: '2026-12-16',
  reports: [{ reportDate: '2026-12-16', completionStatus: 'ready', rows: Array.from({ length: count }, (_, n) => ({
    inventoryNumber: `device-${n}`, substationCode: 'ТП №1', deviceName: `ЛВ ${n + 1}`, deviceType: 'feeder', deviceStatus: 'online',
    current: 100, voltage: 600, temperature: 35, power: 1.5, metrics: {},
  })) }], repairs: [], warnings: [], thresholds: [],
})
function success(init, model) {
  const request = JSON.parse(init.body)
  const payload = JSON.parse(request.messages[1].content.split('\n')[1])
  return Response.json({ model, choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({
    devices: Object.fromEntries(payload.latestDevices.map(d => [d.inventoryNumber, {
      assessment: 'Параметры в норме', level: 'low', riskIndex: 5, factors: [], recommendations: ['Продолжить контроль'],
      forecast: { powerDay: null, temperatureDay: null, explanation: 'Недостаточно истории' }, repairNeeded: false,
    }])), stationForecast: { forecastHour: null, forecastDay: null, forecastWeek: null, forecastMonth: null, explanation: 'Недостаточно истории' },
  }) } }] })
}
async function isolated(run) {
  const original = { ...config }, originalFetch = globalThis.fetch
  Object.assign(config, { cloudflareAccountId: 'synthetic', cloudflareApiToken: 'synthetic-cf', openrouterApiKey: 'synthetic-or', openrouterModel: 'openrouter/free' })
  try { await run() } finally { Object.assign(config, original); globalThis.fetch = originalFetch }
}

test('healthy Cloudflare does not call reserve', () => isolated(async () => {
  globalThis.fetch = async (url, init) => { assert(url.includes('api.cloudflare.com')); return success(init, config.cloudflareModel) }
  const result = await requestStationAnalyses(input())
  assert.deepEqual(result.modelsUsed, [`cloudflare:${config.cloudflareModel}`])
}))

test('quota switches remaining batches to free OpenRouter without retrying Cloudflare format', () => isolated(async () => {
  let cloudflareCalls = 0, reserveCalls = 0
  globalThis.fetch = async (url, init) => {
    if (url.includes('api.cloudflare.com')) {
      cloudflareCalls++
      return Response.json({ success: false, errors: [{ code: 4006, message: 'daily free allocation exhausted' }] }, { status: 429 })
    }
    reserveCalls++
    assert(url.includes('openrouter.ai'))
    assert.equal(init.headers.Authorization, 'Bearer synthetic-or')
    const request = JSON.parse(init.body)
    assert.equal(request.model, 'openrouter/free')
    assert.deepEqual(request.provider.max_price, { prompt: 0, completion: 0 })
    assert.equal(request.response_format.json_schema.name, 'equipment_analysis')
    assert(request.response_format.json_schema.schema.properties.devices)
    return success(init, 'synthetic/model:free')
  }
  const result = await requestStationAnalyses(input(19)) // four groups, concurrency two
  assert.equal(cloudflareCalls, 2) // only the two already in flight; no format retry or later batch
  assert.equal(reserveCalls, 4)
  assert.equal(result.telemetry.deviceAnalyses.length, 19)
  assert.deepEqual(result.modelsUsed, ['openrouter:synthetic/model:free'])
}))

for (const failure of ['network timeout', 'unauthorized', 'unavailable']) {
  test(`${failure} uses reserve`, () => isolated(async () => {
    let cloudflareCalls = 0
    globalThis.fetch = async (url, init) => {
      if (url.includes('api.cloudflare.com')) {
        cloudflareCalls++
        if (failure === 'network timeout') throw new DOMException('timeout', 'TimeoutError')
        return Response.json({ error: { message: failure } }, { status: failure === 'unauthorized' ? 401 : 503 })
      }
      return success(init, 'synthetic/model:free')
    }
    const result = await requestStationAnalyses(input())
    assert.equal(result.telemetry.deviceAnalyses.length, 1)
    assert(cloudflareCalls <= 2)
    assert(result.modelsUsed[0].startsWith('openrouter:'))
  }))
}

test('OpenRouter alone works and can retry unsupported schema as plain JSON', () => isolated(async () => {
  config.cloudflareApiToken = ''
  assert.equal(isStatisticsAiConfigured(), true)
  let calls = 0
  globalThis.fetch = async (url, init) => {
    assert(url.includes('openrouter.ai')); calls++
    if (calls === 1) return Response.json({ error: { message: 'unsupported response_format' } }, { status: 400 })
    assert.equal(JSON.parse(init.body).response_format, undefined)
    return success(init, 'synthetic/model:free')
  }
  await requestStationAnalyses(input())
  assert.equal(calls, 2)
}))

test('both providers failing reports both errors and does not retry quota errors', () => isolated(async () => {
  let calls = 0
  globalThis.fetch = async (url) => {
    calls++
    return url.includes('cloudflare.com')
      ? Response.json({ success: false, errors: [{ code: 4006, message: 'CF quota exhausted' }] }, { status: 429 })
      : Response.json({ error: { message: 'OR rate limited' } }, { status: 429 })
  }
  await assert.rejects(() => requestStationAnalyses(input()), error => error.message.includes('CF quota exhausted') && error.message.includes('OR rate limited'))
  assert.equal(calls, 2)
}))

test('incomplete reserve response cannot become a successful analysis', () => isolated(async () => {
  config.cloudflareApiToken = ''
  globalThis.fetch = async () => Response.json({ choices: [{ message: { content: JSON.stringify({ devices: {}, stationForecast: {} }) } }] })
  await assert.rejects(() => requestStationAnalyses(input()), /ИИ не оценила все приборы/)
}))

test('paid model configuration is rejected before reserve request', () => isolated(async () => {
  config.cloudflareApiToken = ''; config.openrouterModel = 'synthetic/paid'
  globalThis.fetch = async () => { assert.fail('Paid request must never be sent') }
  await assert.rejects(() => requestStationAnalyses(input()), /бесплатного резерва/)
}))
