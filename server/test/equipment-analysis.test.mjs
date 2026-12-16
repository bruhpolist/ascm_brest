import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeDeviceAssessments, buildReportTelemetry } from '../src/modules/analytics/equipment-analysis.ts'
import { config } from '../src/config.ts'
import { requestStationAnalyses } from '../src/modules/analytics/ai-statistics.ts'
const device = (inventoryNumber, station = 'ТП №1', deviceStatus = 'online') => ({ inventoryNumber, substationCode: station, deviceName: 'ЛВ 1', deviceType: 'feeder', deviceStatus, current: 100, voltage: 600, temperature: 35, power: 1.5, metrics: { custom: 42 } })
const assessment = inventoryNumber => ({ inventoryNumber, assessment: 'Параметры проверены', level: 'low', riskIndex: 5, factors: [], recommendations: ['Продолжить контроль'], forecast: { powerDay: null, temperatureDay: null, explanation: 'Недостаточно истории' } })

test('AI values cannot overwrite measurements, invent devices, or manufacture predictions for missing assessments', () => {
  const reports = [{ reportDate: '2026-12-15', completionStatus: 'ready', rows: [device('one'), device('two')] }]
  const telemetry = buildReportTelemetry(reports, [{ ...assessment('one'), power: 9999 }, assessment('invented')])
  assert.equal(telemetry.devices[0].power, 1.5)
  assert.deepEqual(telemetry.deviceAnalyses.map(item => item.inventoryNumber), ['one', 'two'])
  assert.equal(telemetry.deviceAnalyses[1].source, 'unavailable')
  assert.equal(telemetry.deviceAnalyses[1].riskIndex, null)
  assert.equal(telemetry.deviceAnalyses[1].forecast.powerDay, null)
})
test('reported fault cannot become healthy because AI assigned a low risk, offline alone remains ambiguous', () => {
  const result = normalizeDeviceAssessments([assessment('alarm'), assessment('offline')], [device('alarm', 'ТП №1', 'alarm'), device('offline', 'ТП №1', 'offline')])
  assert.equal(result[0].level, 'critical'); assert.equal(result[0].riskIndex, 80)
  assert.equal(result[1].level, 'low')
})
test('station calls retain every device history, cap concurrency, and reconcile aggregate risk with equipment', async () => {
  const originalFetch = globalThis.fetch
  const account = config.cloudflareAccountId, token = config.cloudflareApiToken
  config.cloudflareAccountId = 'synthetic'; config.cloudflareApiToken = 'synthetic'
  let active = 0, maximum = 0
  const calls = []
  const rows = [device('one'), device('two', 'ТП №2', 'alarm'), device('three', 'ТП №3')]
  const input = { generatedAt: '2026-12-15T08:00:00Z', periodStart: '2026-12-14', periodEnd: '2026-12-15', reports: [{ reportDate: '2026-12-15', completionStatus: 'ready', rows }, { reportDate: '2026-12-14', completionStatus: 'ready', rows }], repairs: [], warnings: [], thresholds: [] }
  try {
    globalThis.fetch = async (_url, init) => {
      active++; maximum = Math.max(maximum, active)
      const payload = JSON.parse(JSON.parse(init.body).messages[1].content.split('\n')[1]); calls.push(payload)
      await new Promise(resolve => setTimeout(resolve, 5)); active--
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({
        devices: Object.fromEntries(payload.latestDevices.map(d => [d.inventoryNumber, { ...assessment(d.inventoryNumber), repairNeeded: false }])),
        stationForecast: { forecastHour: 2, forecastDay: 3, forecastWeek: null, forecastMonth: null, explanation: 'История отчётов' },
      }) } }] })
    }
    const result = await requestStationAnalyses(input)
    assert.equal(maximum, 2)
    assert.equal(calls.length, 3)
    assert(calls.every(call => call.latestDevices.length === 1 && call.deviceHistory.length === 2))
    assert.equal(result.telemetry.deviceAnalyses.length, 3)
    assert.equal(result.summary.overallRisk, 'critical')
    assert.equal(result.summary.riskIndex, 80)
    assert.equal(result.risks.equipment[0].failureProbability, 'Не рассчитана')
    assert.equal(result.risks.distribution.reduce((sum, item) => sum + item.value, 0), 3)
    assert.equal(result.loadForecast.periodSeries.day.at(-1).forecast, 9)
    assert.equal(result.loadForecast.periodSeries.day.at(-1).actual, null)
    assert.equal(result.loadForecast.periodSources.day, 'ai')
    assert(result.loadForecast.periodSeries.week.every(point => point.forecast === null))
    assert.equal(result.risks.metrics.find(m => m.id === 'critical-equipment').value, '1')
  } finally { globalThis.fetch = originalFetch; config.cloudflareAccountId = account; config.cloudflareApiToken = token }
})

test('trend prediction uses dated observations and keeps its provenance after snapshot reload', async () => {
  const { reportTrend } = await import('../src/modules/analytics/equipment-analysis.ts')
  const { normalizeAnalysis } = await import('../src/modules/analytics/ai-statistics.ts')
  const reports = [3, 2, 1].map(day => ({ reportDate: `2026-12-0${day}`, completionStatus: 'ready', rows: [{ ...device('one'), power: day, temperature: 30 + day }] }))
  assert.equal(reportTrend(reports, 'one', 'power'), 4)
  assert.equal(reportTrend(reports.slice(0, 2), 'one', 'power'), null)
  const input = { generatedAt: '2026-12-15T08:00:00Z', periodStart: '2026-12-01', periodEnd: '2026-12-03', reports, repairs: [], warnings: [], thresholds: [] }
  const result = normalizeAnalysis({ telemetry: { deviceAnalyses: [assessment('one')] }, loadForecast: {} }, input)
  assert.equal(result.telemetry.deviceAnalyses[0].forecast.powerDay, 4)
  assert.equal(result.telemetry.deviceAnalyses[0].forecast.source, 'report-trend')
  assert.equal(result.loadForecast.substations[0].forecastDay, 4)
  assert.equal(result.loadForecast.source, 'report-trend-with-ai-assessment')
  const reloaded = normalizeAnalysis(result, input)
  assert.equal(reloaded.telemetry.deviceAnalyses[0].forecast.source, 'report-trend')
  assert.equal(reloaded.loadForecast.source, 'report-trend-with-ai-assessment')
  assert(reloaded.dataQuality.some(item => item.code === 'source-report-age'))
  const missing = buildReportTelemetry(reports, [])
  const again = buildReportTelemetry(reports, missing.deviceAnalyses)
  assert.equal(again.deviceAnalyses[0].source, 'unavailable')
})

test('measurement age is distinct from analysis completion and clears only with a fresh source report', async () => {
  const { normalizeAnalysis } = await import('../src/modules/analytics/ai-statistics.ts')
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Minsk' }).format(new Date())
  const yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10)
  const input = { generatedAt: new Date().toISOString(), periodStart: yesterday, periodEnd: yesterday,
    reports: [{ reportDate: yesterday, completionStatus: 'ready', rows: [device('one')] }], repairs: [], warnings: [], thresholds: [] }
  const completed = normalizeAnalysis({ telemetry: { deviceAnalyses: [assessment('one')] } }, input)
  assert(completed.dataQuality.some(item => item.code === 'source-report-age'))
  const freshInput = { ...input, periodStart: today, periodEnd: today, reports: [{ ...input.reports[0], reportDate: today }] }
  const fresh = normalizeAnalysis(completed, freshInput)
  assert.equal(fresh.dataQuality.some(item => item.code === 'source-report-age'), false)
})
