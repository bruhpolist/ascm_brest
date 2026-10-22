import { extendedReport } from './fixtures/ai-report.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AiFormatError, parseAiReport, requestAi } from '../../src/modules/mqtt/analytics/ai.ts'
import { getLocationWeather, parseCoordinates } from '../../src/modules/mqtt/analytics/weather.ts'
import { config } from '../../src/config.ts'

const report = { summary: 'По переданным данным нужна проверка датчика', warnings: [], recommendations: ['Проверить источник'], limitations: ['Время измерения неизвестно'] }
const analysis = { from: '2026-10-22T00:00:00Z', to: '2026-10-22T01:00:00Z', generatedAt: '2026-10-22T01:00:00Z', counts: { ordinary: 1, retained: 0 },
  metrics: [{ topic: 'lora/synthetic', key: 'temperature', warnings: [], limits: { min: 0, max: 40, critical: 30, criticalDirection: 'above' }, points: [], forecast: { points: [] }, lastValue: 5 }] }

test('AI parser accepts fences and surrounding prose, preserves quoted braces, rejects broken JSON safely', () => {
  for (const source of [JSON.stringify(report), `\`\`\`json\n${JSON.stringify(report)}\n\`\`\``, `Результат:\n${JSON.stringify({ ...report, summary: 'Текст с } и { и "кавычками"' })}\nГотово.`]) {
    assert(parseAiReport(source, new Set()).summary)
  }
  for (const source of ['{\nsummary: "bad"}', '{"summary":"truncated', 'no JSON', JSON.stringify({ ...report, warnings: [{ metricId: 'invented', severity: 'critical', text: 'bad' }] })]) {
    assert.throws(() => parseAiReport(source, new Set()), error => error instanceof AiFormatError && !error.message.includes('JSON at position'))
  }
})

test('AI retries malformed/truncated responses and falls back when provider rejects structured formats', async () => {
  const original = { fetch: globalThis.fetch, model: config.openRouterModel, key: config.openRouterApiKey, fallback: config.openRouterFallbackModels }
  config.openRouterModel = 'synthetic-test-model'; config.openRouterApiKey = 'synthetic-test-key'; config.openRouterFallbackModels = []
  try {
    for (const failure of ['malformed', 'truncated', 'unsupported']) {
      const requests = []
      globalThis.fetch = async (_url, options) => {
        const body = JSON.parse(options.body); requests.push(body)
        assert.equal(body.reasoning.enabled, false)
        assert(!body.messages[1].content.includes('\"max\":40'))
        if (failure === 'unsupported' && requests.length <= 2) return new Response('{}', { status: 400 })
        if (requests.length === 1) return Response.json({ choices: [{ finish_reason: failure === 'truncated' ? 'length' : 'stop', message: { content: '{\nsummary: "broken"}' } }] })
        return Response.json({ choices: [{ finish_reason: 'stop', message: { content: [{ type: 'text', text: JSON.stringify(extendedReport(analysis.metrics)) }] } }] })
      }
      const answer = await requestAi(analysis)
      assert.equal(answer.result.version, 2)
      assert.equal(answer.result.metricAssessments.length, analysis.metrics.length)
      assert.equal(requests[0].response_format.type, 'json_schema')
      assert.equal(requests[1].response_format.type, 'json_object')
      assert.equal(requests.length, failure === 'unsupported' ? 3 : 2)
      if (failure === 'unsupported') assert.equal(requests[2].response_format, undefined)
    }
    let requests = 0
    globalThis.fetch = async () => { requests++; return Response.json({ choices: [{ message: { content: 'not JSON' } }] }) }
    await assert.rejects(requestAi(analysis), AiFormatError)
    assert.equal(requests, 3)
  } finally { globalThis.fetch = original.fetch; config.openRouterModel = original.model; config.openRouterApiKey = original.key; config.openRouterFallbackModels = original.fallback }
})

function weatherFixture() {
  const time = 1792627200
  return { timezone: 'Europe/Minsk', current: { time, temperature_2m: -3.5, apparent_temperature: -6, relative_humidity_2m: 80, wind_speed_10m: 3, pressure_msl: 1000, precipitation: 0, weather_code: 0 },
    hourly: { time: [time, time + 3600], temperature_2m: [-3.5, -2] },
    daily: { time: [time], temperature_2m_max: [-2], temperature_2m_min: [-7], precipitation_sum: [0], wind_speed_10m_max: [4], weather_code: [0] } }
}

test('weather validates coordinates, preserves negative values, uses real fields and caches concurrent requests', async () => {
  assert.deepEqual(parseCoordinates({ latitude: '52.0976', longitude: '23.7341' }), { latitude: 52.1, longitude: 23.73 })
  for (const input of [{}, { latitude: '', longitude: '0' }, { latitude: '91', longitude: '0' }, { latitude: '0', longitude: '181' }, { latitude: ['1'], longitude: '2' }, { latitude: 'Infinity', longitude: '2' }]) assert.throws(() => parseCoordinates(input))
  const originalFetch = globalThis.fetch
  let requests = 0
  try {
    globalThis.fetch = async url => {
      requests++
      const params = new URL(url).searchParams
      assert.equal(params.get('timeformat'), 'unixtime')
      assert.equal(params.get('wind_speed_unit'), 'ms')
      return Response.json(weatherFixture())
    }
    const [first, second] = await Promise.all([getLocationWeather({ latitude: 52.1, longitude: 23.73 }), getLocationWeather({ latitude: 52.1, longitude: 23.73 })])
    assert.deepEqual(first, second)
    assert.equal(first.temperature, -3.5)
    assert.equal(first.pressure, 750)
    assert.equal(first.days[0].temperatureMin, -7)
    assert.equal(first.time, new Date(1792627200000).toISOString())
    assert(!JSON.stringify(first).includes('load'))
    await getLocationWeather({ latitude: 52.1, longitude: 23.73 })
    assert.equal(requests, 1)
    globalThis.fetch = async () => { const fixture = weatherFixture(); fixture.current.temperature_2m = null; return Response.json(fixture) }
    await assert.rejects(getLocationWeather({ latitude: 0, longitude: 0 }), /неполные данные/)
    globalThis.fetch = async () => new Response('{}', { status: 503 })
    await assert.rejects(getLocationWeather({ latitude: 0, longitude: 0 }), /недоступен/)
  } finally { globalThis.fetch = originalFetch }
})


test('missing weather triggers a targeted repair while valid MQTT diagnostics remain recoverable', async () => {
  const original = { fetch: globalThis.fetch, model: config.openRouterModel, key: config.openRouterApiKey, fallback: config.openRouterFallbackModels }
  config.openRouterModel='synthetic-test-model';config.openRouterApiKey='synthetic-test-key';config.openRouterFallbackModels=[]
  const weather={source:'Open-Meteo',coLocated:false,time:analysis.generatedAt,current:{temperature:5},hourly:[],days:[]}
  try {
    let requests=0
    globalThis.fetch=async (_url,options)=>{
      requests++
      if(requests>1)assert(JSON.parse(options.body).messages[1].content.includes('weather_coverage'))
      return Response.json({choices:[{message:{content:JSON.stringify(extendedReport(analysis.metrics,requests>1))}}]})
    }
    const repaired=await requestAi(analysis,weather)
    assert.equal(requests,2);assert.equal(repaired.result.weatherImpact.factors.length,5)
    requests=0
    globalThis.fetch=async()=>{requests++;return Response.json({choices:[{message:{content:JSON.stringify(extendedReport(analysis.metrics))}}]})}
    const partial=await requestAi(analysis,weather)
    assert.equal(requests,3);assert.equal(partial.result.weatherImpact,null)
    assert.equal(partial.result.metricAssessments.length,analysis.metrics.length)
    assert(partial.result.validationNotes.some(note=>note.startsWith('Погода:')))
  }finally{globalThis.fetch=original.fetch;config.openRouterModel=original.model;config.openRouterApiKey=original.key;config.openRouterFallbackModels=original.fallback}
})
