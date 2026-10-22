import { extendedReport } from './fixtures/ai-report.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyseMetric } from '../../src/modules/mqtt/analytics/model.ts'
import { parseAiReport, compactMqttAnalysis, runMqttAi } from '../../src/modules/mqtt/analytics/ai.ts'
import { parseAnalysisOptions } from '../../src/modules/mqtt/analytics/router.ts'
import { mqttNotificationTarget } from '../../src/modules/mqtt/notification-target.ts'
import express from 'express'
import http from 'node:http'
import { once } from 'node:events'
import { mqttAnalyticsRouter } from '../../src/modules/mqtt/analytics/router.ts'

const start = Date.parse('2026-10-22T09:00:00Z')
const points = values => values.map((value, index) => ({ time: new Date(start + index * 600000).toISOString(), value, min: value, max: value, count: 1 }))
const base = { topic: 'lora/test', key: 'temperature', label: 'Температура', unit: '°C',
  points: points([1, 2, 3, 4, 5, 6, 7]), limits: { min: 0, max: 10, critical: 8, criticalDirection: 'above' },
  cadenceSeconds: 600, now: new Date(start + 70 * 60000).toISOString(), forecastMinutes: 60 }

test('MQTT forecast uses chronological data, future times, configured thresholds and limited horizons', () => {
  const result = analyseMetric(base)
  assert.equal(result.sampleCount, 7)
  assert.equal(result.lastValue, 7)
  assert(Math.abs(result.forecast.slopePerHour - 6) < 1e-9)
  assert.equal(result.forecast.horizonMinutes, 30)
  assert(result.forecast.points.every(point => Date.parse(point.time) > Date.parse(base.now)))
  assert(result.forecast.points.every(point => point.lower <= point.value && point.upper >= point.value))
  assert(result.warnings.some(w => w.code === 'forecast-threshold'))
  assert(!result.warnings.some(w => w.code === 'threshold'))
  // Latest raw measurement, not bucket average, determines the current warning.
  const changed = analyseMetric({ ...base, points: [...base.points.slice(0, -1), { ...base.points.at(-1), last: 9 }] })
  assert.equal(changed.lastValue, 9)
  assert(changed.warnings.some(w => w.code === 'threshold'))
})

test('short, stale and discrete series do not produce invented forecasts', () => {
  for (const input of [{ ...base, points: points([1, 2]) }, { ...base, now: new Date(start + 4 * 3600000).toISOString() }, { ...base, discrete: true, key: 'socket_status' }, { ...base, points: [] }]) {
    const result = analyseMetric(input)
    assert.equal(result.forecast.points.length, 0)
    assert(result.forecast.reason)
  }
  const constant = analyseMetric({ ...base, points: points([3, 3, 3, 3, 3, 3, 3]) })
  assert.equal(constant.forecast.slopePerHour, 0)
  assert(constant.forecast.points.every(point => point.value === 3))
})

test('counter resets and long missing intervals are not interpreted as normal consumption trends', () => {
  const counter = analyseMetric({ ...base, key: 'water', points: points([10, 11, 12, 13, 0, 1, 2]) })
  assert(counter.warnings.some(w => w.code === 'counter-reset'))
  assert.equal(counter.forecast.points.length, 0)
  assert(counter.ratePerHour >= 0)
  const before = points([100, 200, 300]).map(point => ({ ...point, time: new Date(Date.parse(point.time) - 86400000).toISOString() }))
  const afterGap = analyseMetric({ ...base, points: [...before, ...base.points] })
  assert(afterGap.warnings.some(w => w.code === 'gaps'))
  assert(Math.abs(afterGap.forecast.slopePerHour - 6) < 1e-9)
})

test('AI schema restricts metric references and notification targets preserve device identity', () => {
  const report = { summary: 'Фактическая сводка', warnings: [{ metricId: 'lora/test/temperature', severity: 'warning', text: 'Проверить рост температуры' }], recommendations: ['Проверить датчик'], limitations: ['Время измерения не передано'] }
  assert.deepEqual(parseAiReport(JSON.stringify(report), new Set(['lora/test/temperature'])), report)
  assert.throws(() => parseAiReport(JSON.stringify(report), new Set(['lora/other/temperature'])))
  assert.throws(() => parseAiReport('{"summary":"без структуры"}', new Set()))
  assert.equal(mqttNotificationTarget({ mqttTopic: 'lora/device 1' }), '/mqtt-telemetry/devices/lora%2Fdevice%201')
  assert.equal(mqttNotificationTarget({ mqttTopic: 'https://foreign.invalid' }), undefined)
  assert.equal(mqttNotificationTarget(null), undefined)
  assert.throws(() => parseAnalysisOptions({ period: 'year' }))
  assert.throws(() => parseAnalysisOptions({ forecastMinutes: 999 }))
})

test('AI endpoint requires explicit consent before any external processing', async () => {
  const app = express(); app.use(express.json()); app.use('/analytics', mqttAnalyticsRouter)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const response = await new Promise((resolve, reject) => {
      const request = http.request({ hostname: '127.0.0.1', port: server.address().port, path: '/analytics/ai', method: 'POST', headers: { 'Content-Type': 'application/json' } }, result => {
        let body = ''; result.on('data', chunk => { body += chunk }); result.on('end', () => resolve({ status: result.statusCode, body: JSON.parse(body) }))
      })
      request.on('error', reject); request.end(JSON.stringify({ period: 'day' }))
    })
    assert.equal(response.status, 400)
    assert.match(response.body.message, /передачу/)
  } finally { await new Promise(resolve => server.close(resolve)) }
})

test('real SQL analytics excludes retained and mocked AI responses persist, cache and validate', { skip: process.env.MQTT_TEST_DB !== 'true' }, async () => {
  const { db } = await import('../../src/db.ts')
  const { config } = await import('../../src/config.ts')
  const { getMqttAnalysis } = await import('../../src/modules/mqtt/analytics/service.ts')
  const connection = await db.connect()
  const originalQuery = db.query, originalFetch = globalThis.fetch, originalKey = config.openRouterApiKey, originalModels = config.openRouterFallbackModels
  const tables = ['mqtt_messages', 'mqtt_device_states', 'mqtt_metric_limits', 'mqtt_ai_analyses']
  try {
    await connection.query(`create temp table mqtt_messages (id bigserial,topic text,device_topic text,raw_payload text,telemetry_payload jsonb,received_at timestamptz,retained boolean);
      create temp table mqtt_device_states (topic text,payload jsonb,field_times jsonb,received_at timestamptz,retained boolean);
      create temp table mqtt_metric_limits (topic text,key text,min double precision,max double precision,critical double precision,critical_direction text);
      create temp table mqtt_ai_analyses (id bigserial,period text,topic text,forecast_minutes int,model text,result jsonb,input_summary jsonb,
        created_at timestamptz default now(),source_until timestamptz,source_last_at timestamptz);`)
    const now = new Date(), anchor = now.getTime() - 60 * 60000
    for (let index = 0; index < 7; index++) {
      await connection.query(`insert into mqtt_messages (topic,device_topic,raw_payload,telemetry_payload,received_at,retained)
        values ('lora/temperature/test','lora/test','secret raw source',$1::jsonb,$2,false)`, [JSON.stringify({ temperature: index + 1 }), new Date(anchor + index * 600000)])
    }
    await connection.query(`insert into mqtt_messages (topic,device_topic,raw_payload,telemetry_payload,received_at,retained)
      values ('lora/temperature/test','lora/test','secret raw source','{"temperature":9000}',now()-interval '1 second',true);
      insert into mqtt_device_states values ('lora/test','{"temperature":9000}','{}',now(),true);
      insert into mqtt_metric_limits values ('lora/test','temperature',0,10,8,'above');`)
    let queued = Promise.resolve()
    db.query = (...args) => {
      const result = queued.then(() => connection.query(...args))
      queued = result.catch(() => undefined)
      return result
    }
    config.openRouterApiKey = 'mock-key'; config.openRouterFallbackModels = []
    const analysis = await getMqttAnalysis({ period: 'day', forecastMinutes: 60 })
    assert.equal(analysis.counts.ordinary, 7)
    assert.equal(analysis.counts.retained, 1)
    assert.equal(analysis.metrics[0].lastValue, 7)
    assert.equal(analysis.metrics[0].sampleCount, 7)
    assert(!JSON.stringify(compactMqttAnalysis(analysis)).includes('9000'))
    let requests = 0
    globalThis.fetch = async (_url, options) => {
      requests++
      const body = JSON.parse(options.body)
      assert(!body.messages[1].content.includes('secret raw source'))
      assert(!body.messages[1].content.includes('9000'))
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(extendedReport(analysis.metrics)) } }] }), { status: 200 })
    }
    const [first, duplicate] = await Promise.all([runMqttAi({ period: 'day', forecastMinutes: 60 }), runMqttAi({ period: 'day', forecastMinutes: 60 })])
    assert.equal(first.id, duplicate.id)
    await runMqttAi({ period: 'day', forecastMinutes: 60 })
    assert.equal(requests, 1)
    assert.equal((await connection.query('select count(*)::int as n from mqtt_ai_analyses')).rows[0].n, 1)
    await connection.query("update mqtt_metric_limits set critical=9 where topic='lora/test'")
    assert.equal((await getMqttAnalysis({ period: 'day', forecastMinutes: 60 })).aiLatest.outdated, true)
    await runMqttAi({ period: 'day', forecastMinutes: 60 })
    assert.equal(requests, 2)
    globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: 'unusable' } }] }), { status: 200 })
    await assert.rejects(runMqttAi({ period: 'day', forecastMinutes: 15 }))
    assert.equal((await connection.query('select count(*)::int as n from mqtt_ai_analyses')).rows[0].n, 2)

    // Qualitative and boolean states are ordinary-source observations too.
    await connection.query(`insert into mqtt_messages (topic,device_topic,raw_payload,telemetry_payload,received_at,retained) values
      ('lora/test','lora/test','state','{"socket_status":"on","tamper":false,"alarm":"normal"}',now()-interval '2 minutes',false),
      ('lora/test','lora/test','state','{"socket_status":"off","tamper":true,"alarm":"trigger"}',now()-interval '1 minute',false),
      ('lora/test','lora/test','retained','{"alarm":"retained-only"}',now(),true);
      update mqtt_device_states set payload=payload||'{"socket_status":"off","tamper":true,"alarm":"retained-only"}'::jsonb;
      insert into mqtt_metric_limits values ('lora/test','tamper',null,null,1,'above');`)
    const withStates = await getMqttAnalysis({ period: 'day', forecastMinutes: 60 })
    const alarm = withStates.metrics.find(m => m.key === 'alarm')
    assert.equal(alarm.latestState.value, 'trigger')
    assert.equal(alarm.latestState.previousValue, 'normal')
    assert.equal(alarm.latestState.transitions, 1)
    assert.equal(alarm.sampleCount, 2)
    assert.equal(withStates.metrics.find(m => m.key === 'tamper').latestState.value, true)
    assert(withStates.metrics.find(m => m.key === 'tamper').warnings.some(w => w.code === 'threshold' && w.severity === 'critical'))
    assert(!JSON.stringify(compactMqttAnalysis(withStates)).includes('retained-only'))
    let aiCalls = 0, weatherCalls = 0
    globalThis.fetch = async (url, options) => {
      if (String(url).includes('api.open-meteo.com')) {
        weatherCalls++
        const time = Math.floor(Date.now() / 1000)
        return Response.json({ timezone: 'UTC', current: { time, temperature_2m: 5, apparent_temperature: 3, relative_humidity_2m: 80, wind_speed_10m: 3, pressure_msl: 1000, precipitation: 1, weather_code: 61 },
          hourly: { time: [time + 3600], temperature_2m: [6] }, daily: { time: [time], temperature_2m_max: [8], temperature_2m_min: [1], precipitation_sum: [2], wind_speed_10m_max: [5], weather_code: [61] } })
      }
      aiCalls++
      const input = JSON.parse(JSON.parse(options.body).messages[1].content)
      assert(input.weather)
      assert.equal(input.weather.current.temperature, 5)
      assert(!JSON.stringify(input).includes('latitude'))
      assert(!JSON.stringify(input).includes('longitude'))
      return Response.json({ choices: [{ message: { content: JSON.stringify(extendedReport(input.metrics, true)) } }] })
    }
    const coordinates = { latitude: 1, longitude: 2, coLocated: false }
    const weatherReport = await runMqttAi({ period: 'day', forecastMinutes: 60 }, coordinates)
    assert.equal(weatherReport.result.weatherImpact.factors.length, 5)
    assert.equal(weatherReport.result.weatherSource.coLocated, false)
    await runMqttAi({ period: 'day', forecastMinutes: 60 }, coordinates)
    assert.equal(aiCalls, 1)
    assert.equal(weatherCalls, 1)
    await runMqttAi({ period: 'day', forecastMinutes: 60 }, { ...coordinates, coLocated: true })
    assert.equal(aiCalls, 2)
    await runMqttAi({ period: 'day', forecastMinutes: 60 }, { ...coordinates, coLocated: true }, true)
    assert.equal(aiCalls, 3, 'manual force must bypass a fresh cached report')
    const savedContext = (await connection.query('select input_summary from mqtt_ai_analyses order by id desc limit 1')).rows[0].input_summary
    assert(!JSON.stringify(savedContext).includes('latitude'))
    assert(!JSON.stringify(savedContext).includes('longitude'))
    for(const id of [9,17]) await connection.query(`insert into mqtt_ai_analyses(id,period,topic,forecast_minutes,model,result,input_summary,source_until,source_last_at)
      select $1,period,topic,forecast_minutes,model,result,input_summary,source_until,source_last_at from mqtt_ai_analyses order by id desc limit 1`,[id])
    assert.equal((await getMqttAnalysis({period:'day',forecastMinutes:60})).aiLatest.id,'17')

  } finally {
    db.query = originalQuery; globalThis.fetch = originalFetch; config.openRouterApiKey = originalKey; config.openRouterFallbackModels = originalModels
    await connection.query(`drop table if exists ${tables.map(name => `pg_temp.${name}`).join(',')}`)
    connection.release(); await db.end()
  }
})
