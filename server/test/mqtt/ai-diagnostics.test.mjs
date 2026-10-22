import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyseMetric } from '../../src/modules/mqtt/analytics/model.ts'
import { parseAiReport, compactMqttAnalysis, AiFormatError } from '../../src/modules/mqtt/analytics/ai.ts'
import { currentAiForecast } from '../../../client/src/modules/mqtt-analytics/model/ai-forecast.ts'
import { extendedReport } from './fixtures/ai-report.mjs'

const now = '2026-10-22T12:00:00.000Z'
const metric = analyseMetric({ topic: 'lora/synthetic', key: 'temperature', label: 'Температура', unit: '°C', now, forecastMinutes: 30, cadenceSeconds: 600,
  points: Array.from({ length: 7 }, (_, index) => ({ time: new Date(Date.parse(now) - (6 - index) * 600000).toISOString(), value: 20 + index / 10, min: 20 + index / 10, max: 20 + index / 10, count: 1 })),
  limits: { min: 0, max: 40, critical: 30, criticalDirection: 'above' } })
const analysis = { from: metric.points[0].time, to: now, generatedAt: now, metrics: [metric], counts: { ordinary: 7, retained: 0 }, broker: { enabled: true, connected: true, subscribed: true, lastMessageAt: now } }
const ids = new Set(['lora/synthetic/temperature'])
const parse = report => parseAiReport(JSON.stringify(report), ids, analysis)
const available = () => {
  const report = extendedReport([metric])
  report.forecasts[0] = { metricId: [...ids][0], status: 'available', reason: 'Консервативная оценка по наблюдаемому росту.', assumptions: ['Условия передачи и процесса сохраняются.'],
    points: [{ time: '2026-10-22T12:10:00.000Z', value: 20.65 }, { time: '2026-10-22T12:20:00.000Z', value: 20.7 }] }
  report.findings = [{ title: 'Наблюдаемый рост температуры', severity: 'info', metricIds: [...ids], evidence: ['Последнее показание 20,6 °C.'], possibleCauses: ['Возможно изменение условий окружающей среды.'], actions: ['Сверить датчик с первоисточником.'], verification: 'Сопоставить следующие публикации и условия установки.' }]
  return report
}

test('extended diagnostic report requires coverage of every metric and known references', () => {
  assert.equal(parse(available()).metricAssessments.length, 1)
  for (const mutate of [r => { r.metricAssessments = [] }, r => r.metricAssessments.push(r.metricAssessments[0]), r => { r.findings[0].metricIds = ['invented'] }, r => { r.findings[0].actions = [] }, r => { r.forecasts = [] }, r => { r.metricAssessments = [null] }]) {
    const report = available(); mutate(report); assert.throws(() => parse(report), AiFormatError)
  }
  assert.throws(() => parse({ summary: 'old', warnings: [], recommendations: [], limitations: [] }), AiFormatError)
})

test('AI forecast validation prevents invented time ranges, backwards counters and forecasts through missing data', () => {
  assert.equal(parse(available()).forecasts[0].sourceAt, metric.lastAt)
  for (const mutate of [r => { r.forecasts[0].points[0].time = now }, r => { r.forecasts[0].points[1].time = '2026-10-22T13:00:00Z' }, r => { r.forecasts[0].points.reverse() }, r => { r.forecasts[0].status = 'unavailable' }]) {
    const report = available(); mutate(report); assert.throws(() => parse(report), AiFormatError)
  }
  for (const changed of [{ ...metric, discrete: true }, { ...metric, stale: true }, { ...metric, forecast: { ...metric.forecast, points: [] } }, { ...metric, cumulative: true, lastValue: 99 }]) {
    assert.throws(() => parseAiReport(JSON.stringify(available()), ids, { ...analysis, metrics: [changed] }), AiFormatError)
  }
})

test('weather report requires all five factors and distinguishes absent and supplied context', () => {
  const weather = { source: 'Open-Meteo', coLocated: false, time: now, current: { temperature: 5 }, hourly: [], days: [] }
  const report = extendedReport([metric], true)
  const valid = parseAiReport(JSON.stringify(report), ids, analysis, weather)
  assert.equal(valid.weatherImpact.factors.length, 5)
  assert.equal(valid.weatherSource.coLocated, false)
  assert.throws(() => parseAiReport(JSON.stringify(report), ids, analysis), AiFormatError)
  report.weatherImpact.factors.pop()
  assert.throws(() => parseAiReport(JSON.stringify(report), ids, analysis, weather), AiFormatError)
})

test('AI input includes chronological history and states, without graphical limits', () => {
  const packed = compactMqttAnalysis(analysis)
  assert.equal(packed.metrics[0].history.length, 7)
  assert.equal(packed.metrics[0].history.at(-1).last, metric.lastValue)
  assert.equal(packed.metrics[0].limits.max, undefined)
  assert.equal(packed.metrics[0].limits.critical, 30)
  assert.equal(packed.broker.connected, true)
})

test('chart displays only the selected metric forecast with matching source and remaining horizon', () => {
  const result = parse(available())
  const saved = { result, createdAt: now, sourceLastAt: metric.lastAt }
  assert(currentAiForecast(metric, saved, Date.parse(now)).forecast)
  assert.equal(currentAiForecast(metric, saved, Date.parse(now) + 3600000).forecast, null)
  assert(currentAiForecast({ ...metric, lastValue: 25, lastAt: '2026-10-22T12:05:00.000Z' }, saved, Date.parse(now)).forecast)
  assert.equal(currentAiForecast({ ...metric, cumulative: true, lastValue: 5 }, saved, Date.parse(now)).forecast, null)
  assert.equal(currentAiForecast({ ...metric, topic: 'lora/other' }, saved, Date.parse(now)).forecast, null)
  assert.equal(currentAiForecast({ ...metric, stale: true }, saved, Date.parse(now)).forecast, null)
})

test('extended analysis does not cap the count of findings, evidence or recommendations', () => {
  const report = available()
  report.findings = Array.from({length: 24}, (_, index) => ({...report.findings[0],title:`Проверка ${index+1}`,evidence:Array.from({length:8},()=> 'Наблюдение по данным.')}))
  report.recommendations = Array.from({length:24},(_,index)=> `Рекомендация ${index+1}`)
  assert.equal(parse(report).findings.length,24)
  assert.equal(parse(report).recommendations.length,24)
})

test('known critical thresholds require a critical assessment and an actionable critical finding', () => {
  const criticalMetric = {...metric,warnings:[{code:'threshold',severity:'critical',message:'Configured threshold reached'}]}
  const context = {...analysis,metrics:[criticalMetric]}
  const report = available()
  assert.throws(()=>parseAiReport(JSON.stringify(report),ids,context),AiFormatError)
  report.metricAssessments[0].status='critical'
  report.findings[0].severity='critical'
  assert.equal(parseAiReport(JSON.stringify(report),ids,context).findings[0].severity,'critical')
})
