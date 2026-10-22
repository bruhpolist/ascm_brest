import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyseMetric } from '../../src/modules/mqtt/analytics/model.ts'
import { parseAiReport, compactMqttAnalysis, AiFormatError } from '../../src/modules/mqtt/analytics/ai.ts'
import { currentAiForecast } from '../../../client/src/modules/mqtt-analytics/model/ai-forecast.ts'
import { normalizeAiReport } from '../../src/modules/mqtt/analytics/ai-normalize.ts'
import { validateAiReport } from '../../src/modules/mqtt/analytics/ai-contract.ts'
import { extendedReport } from './fixtures/ai-report.mjs'

const now = '2026-10-22T12:00:00.000Z'
const metric = analyseMetric({ topic: 'lora/synthetic', key: 'temperature', label: 'Температура', unit: '°C', now, forecastMinutes: 30, cadenceSeconds: 600,
  points: Array.from({ length: 7 }, (_, index) => ({ time: new Date(Date.parse(now) - (6 - index) * 600000).toISOString(), value: 20 + index / 10, min: 20 + index / 10, max: 20 + index / 10, count: 1 })),
  limits: { min: 0, max: 40, critical: 30, criticalDirection: 'above' } })
const analysis = { period: 'day', from: new Date(Date.parse(now) - 86400000).toISOString(), to: now, generatedAt: now, metrics: [metric], counts: { ordinary: 7, retained: 0 }, broker: { enabled: true, connected: true, subscribed: true, lastMessageAt: now } }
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
  for (const mutate of [r => { r.metricAssessments = [] }, r => r.metricAssessments.push(r.metricAssessments[0]), r => { r.findings[0].metricIds = ['invented'] }, r => { r.findings[0].actions = [] }, r => { r.metricAssessments = [null] }]) {
    const report = available(); mutate(report); assert.throws(() => parse(report), AiFormatError)
  }
  assert.throws(() => parse({ summary: 'old', warnings: [], recommendations: [], limitations: [] }), AiFormatError)
})

test('AI forecast validation prevents invented time ranges, backwards counters and forecasts through missing data', () => {
  assert.equal(parse(available()).forecasts[0].sourceAt, metric.lastAt)
  for (const mutate of [r => { r.forecasts[0].points[0].time = now }, r => { r.forecasts[0].points[1].time = '2026-10-22T13:00:00Z' }, r => { r.forecasts[0].points.reverse() }, r => { r.forecasts[0].status = 'unavailable' }]) {
    const report = available(); mutate(report); const result = parse(report); assert.equal(result.forecasts[0].status, 'unavailable'); assert(result.validationNotes.length)
  }
  for (const changed of [{ ...metric, discrete: true }, { ...metric, stale: true }, { ...metric, forecast: { ...metric.forecast, points: [] } }, { ...metric, cumulative: true, lastValue: 99 }]) {
    assert.equal(parseAiReport(JSON.stringify(available()), ids, { ...analysis, metrics: [changed] }).forecasts[0].status, 'unavailable')
  }
})

test('incomplete optional weather preserves valid core without fabricating missing factors', () => {
  const weather = { source: 'Open-Meteo', coLocated: false, time: now, current: { temperature: 5 }, hourly: [], days: [] }
  const report = extendedReport([metric], true)
  const valid = parseAiReport(JSON.stringify(report), ids, analysis, weather)
  assert.equal(valid.weatherImpact.factors.length, 5)
  assert.equal(valid.weatherSource.coLocated, false)
  assert.equal(parseAiReport(JSON.stringify(report), ids, analysis).weatherImpact, null)
  report.weatherImpact.factors.pop()
  const partial = parseAiReport(JSON.stringify(report), ids, analysis, weather)
  assert.equal(partial.weatherImpact.factors.length, 4); assert(partial.validationNotes.some(n => n.startsWith('Погода:')))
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


test('missing optional forecasts never discard diagnostics or manufacture numeric predictions', () => {
  for (const forecasts of [[], null, {}, 'invalid']) {
    const result = parse({ ...available(), forecasts })
    assert.equal(result.findings.length, 1)
    assert.equal(result.forecasts[0].status, 'unavailable')
    assert.deepEqual(result.forecasts[0].points, [])
  }
})

test('final recovery labels factual coverage and critical checks separately from AI', () => {
  const critical = { ...metric, warnings: [{ code: 'threshold', severity: 'critical', message: 'Actual configured threshold exceeded' }] }
  const context = { ...analysis, metrics: [critical] }
  const incomplete = { ...available(), metricAssessments: [] }
  const recovered = validateAiReport(normalizeAiReport(incomplete, context, null, true), ids, context)
  assert.equal(recovered.metricAssessments[0].origin, 'rules')
  assert.equal(recovered.findings.find(f => f.severity === 'critical').origin, 'rules')
  assert(recovered.validationNotes.length)
  assert.throws(() => normalizeAiReport({ ...incomplete, findings: [] }, context, null, true), AiFormatError)
  incomplete.findings[0].metricIds = ['invented']
  assert.throws(() => validateAiReport(normalizeAiReport(incomplete, context, null, true), ids, context), AiFormatError)
})


test('daily forecast context keeps the whole day independently of a short display period', () => {
  const daily = analyseMetric({topic:metric.topic,key:metric.key,label:metric.label,unit:metric.unit,now,forecastMinutes:30,cadenceSeconds:1800,limits:metric.limits,
    points:Array.from({length:48},(_,i)=>({time:new Date(Date.parse(now)-(47-i)*1800000).toISOString(),value:20+i/100,min:20+i/100,max:20+i/100,count:1}))})
  const short = analyseMetric({topic:metric.topic,key:metric.key,label:metric.label,unit:metric.unit,now,forecastMinutes:30,cadenceSeconds:1800,limits:metric.limits,points:daily.points.slice(-3)})
  assert.equal(short.forecast.points.length,0)
  const selected={...analysis,period:'hour',metrics:[short]},day={...analysis,metrics:[daily]}
  const context=compactMqttAnalysis(selected,null,day)
  assert.equal(context.metrics[0].history.length,3)
  assert.equal(context.metrics[0].forecastHistory.length,48)
  assert.equal(context.metrics[0].forecastHistory[0].time,daily.points[0].time)
  const result=parseAiReport(JSON.stringify(available()),ids,selected,null,day)
  assert.equal(result.forecasts[0].status,'available')
  assert.equal(result.forecastWindow.period,'day')
  assert(currentAiForecast(short,{result,createdAt:now,sourceLastAt:daily.lastAt},Date.parse(now)).forecast)
  const legacy={...result}; delete legacy.forecastWindow
  assert.equal(currentAiForecast(short,{result:legacy},Date.parse(now)).forecast,null)
})

test('structured summaries survive validation and malformed optional sections use the saved summary', () => {
  const report=available(); report.summarySections=[{title:'Температура',text:'Последнее показание 20,6 °C.'},{title:'Проверка',text:'Сверить источник.'}]
  assert.deepEqual(parse(report).summarySections,report.summarySections)
  report.summarySections=[null]
  assert.equal(parse(report).summarySections,undefined)
})
