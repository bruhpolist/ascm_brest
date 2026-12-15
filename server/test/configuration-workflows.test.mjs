import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { generateMetricValues } from '../src/modules/analytics/demo-reports.ts'
import { isAnalysisDue, statisticsSchedule } from '../src/modules/analytics/ai-jobs.ts'
import { normalizeAnalyticsSettings } from '../src/modules/analytics/config.ts'

test('generated measurements respect configured ranges, commas and equal bounds', () => {
  const cards = [{ id: 'custom', values: { min: '-3,5', max: '7.25' } }, { id: 'fixed', values: { min: '8', max: '8' } }]
  for (const random of [0, 0.17, 0.5, 0.99, 1]) {
    const values = generateMetricValues(cards, () => random)
    assert.ok(Number(values.custom) >= -3.5 && Number(values.custom) <= 7.25)
    assert.equal(values.fixed, '8')
  }
  assert.throws(() => generateMetricValues([{ id: 'unset', values: { min: '', max: '5' } }]))
  assert.throws(() => generateMetricValues([{ id: 'inverted', values: { min: '6', max: '5' } }]))
})
test('custom hours cross Minsk midnight and retain the next daily run', () => {
  const schedule = { enabled: true, hours: [2, 17] }
  assert.equal(isAnalysisDue(new Date('2026-11-19T20:00:00Z'), schedule), false)
  assert.equal(isAnalysisDue(new Date('2026-11-19T23:00:05Z'), schedule), true)
  assert.equal(isAnalysisDue(new Date('2026-11-19T23:00:05Z'), { ...schedule, enabled: false }), false)
  assert.equal(statisticsSchedule(new Date('2026-11-19T20:00:00Z'), schedule).nextRunAt, '2026-11-19T23:00:00.000Z')
  assert.equal(statisticsSchedule(new Date('2026-11-19T23:00:00Z'), schedule).slot, '2026-11-19T23:00:00.000Z')
  assert.equal(statisticsSchedule(new Date('2026-11-19T23:00:00Z'), schedule).nextRunAt, '2026-11-20T14:00:00.000Z')
  assert.deepEqual(normalizeAnalyticsSettings({ analysisSchedule: { enabled: false, hours: [17, 2, 2] } }).analysisSchedule, { enabled: false, hours: [2, 17] })
  assert.equal(normalizeAnalyticsSettings({ analysisSchedule: { enabled: true, hours: [] } }).analysisSchedule, undefined)
})

test('reports, schedule permissions and browser sessions through the API', { skip: process.env.ANALYTICS_TEST_DB !== 'true' }, async () => {
  const { config } = await import('../src/config.ts')
  const pg = await import('pg')
  const url = new URL(config.databaseUrl)
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
  const admin = new pg.default.Pool({ connectionString: url.toString() })
  const name = `ascm_workflows_test_${process.pid}_${Date.now()}`
  await admin.query(`create database "${name}"`)
  url.pathname = `/${name}`
  const { db } = await import('../src/db.ts')
  db.options.connectionString = url.toString()
  let server
  const reserveDir = await mkdtemp(path.join(tmpdir(), 'ascm-reserve-test-'))
  process.env.RESERVES_DIR = reserveDir
  try {
    const { schemaSql, seedSql } = await import('../src/schema.ts')
    await db.query(schemaSql); await db.query((await import('../src/modules/alarms/case-schema.ts')).alarmCaseSql); await db.query(seedSql); await db.query('delete from daily_reports')
    const express = (await import('express')).default
    const app = express(); app.use(express.json({ limit: '3mb' }))
    const { registerAnalyticsService } = await import('../src/modules/analytics/index.ts')
    registerAnalyticsService(app)
    app.use('/api', (await import('../src/routes.ts')).apiRouter)
    app.use((error, _req, res, _next) => res.status(500).json({ message: error.message }))
    server = app.listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    const base = `http://127.0.0.1:${server.address().port}/api`
    let cookie = ''
    async function request(path, method = 'GET', json) {
      const response = await fetch(base + path, { method, headers: { cookie, 'content-type': 'application/json' }, body: json ? JSON.stringify(json) : undefined })
      const cookies = response.headers.getSetCookie()
      if (cookies.length) cookie = cookies.map((value) => value.split(';')[0]).join('; ')
      return { status: response.status, body: await response.json() }
    }
    assert.equal((await request('/analytics/analysis-schedule')).status, 401)
    const login = await request('/auth/login', 'POST', { login: 'petrova@scada.ru', password: 'dispatcher' })
    assert.equal(login.status, 200)
    assert.match(cookie, /_browser=/)
    const browserCookie = cookie.split('; ').find((part) => part.includes('_browser='))
    cookie = browserCookie
    assert.equal((await request('/auth/login', 'POST', { login: 'petrova@scada.ru', password: 'dispatcher' })).status, 200)
    assert.equal((await db.query('select count(*)::int as count from user_sessions where user_id = $1', [login.body.user.id])).rows[0].count, 1)
    const adminCookie = cookie
    cookie = ''
    assert.equal((await request('/auth/login', 'POST', { login: 'petrova@scada.ru', password: 'dispatcher' })).status, 200)
    assert.equal((await db.query('select count(*)::int as count from user_sessions where user_id = $1', [login.body.user.id])).rows[0].count, 2)
    assert.equal((await request('/security/sessions')).body.length, 2)
    cookie = ''
    assert.equal((await request('/auth/login', 'POST', { login: 'ivanov.engineer@scada.ru', password: 'dispatcher' })).status, 200)
    assert.equal((await request('/analytics/analysis-schedule', 'PUT', { enabled: true, hours: [10] })).status, 403)
    cookie = adminCookie
    assert.equal((await request('/analytics/analysis-schedule', 'PUT', { enabled: true, hours: [] })).status, 400)
    const schedule = { enabled: false, hours: [2, 17] }
    assert.deepEqual((await request('/analytics/analysis-schedule', 'PUT', schedule)).body, schedule)
    assert.deepEqual((await request('/analytics/analysis-schedule')).body, schedule)
    const settings = (await request('/analytics/settings')).body
    delete settings.analysisSchedule
    await request('/analytics/settings', 'PUT', settings)
    assert.deepEqual((await request('/analytics/analysis-schedule')).body, schedule)
    const custom = { id: 'custom-section', title: 'Свой раздел', description: 'Пояснение диспетчера', tabId: 'custom-example', widgetIds: ['summary-current-load', 'telemetry-total-power'] }
    settings.pages.push(custom); settings.visibleTabs.push(custom.tabId)
    assert.equal((await request('/analytics/settings', 'PUT', settings)).status, 200)
    assert.deepEqual((await request('/analytics/settings')).body.pages.at(-1), custom)
    const result = await request('/daily-reports/test-data', 'POST', { endDate: '2026-11-19' })
    assert.equal(result.status, 200, JSON.stringify(result.body))
    assert.equal(result.body.created, 14)
    assert.ok(result.body.incidents > 0)
    const analytics = await request('/analytics/report-data')
    assert.equal(analytics.status, 200, JSON.stringify(analytics.body))
    assert.ok(analytics.body.incidents.some(incident => incident.demo))
    assert.equal(analytics.body.demoHourly, true)
    const day = analytics.body.loadForecast.periodSeries.day
    assert.ok(new Set(day.flatMap(point => point.actual == null ? [] : [point.actual])).size > 5)
    assert.ok(day.at(-1).forecast > 0)
    assert.equal(day.at(-1).actual, null)
    const report = (await request('/daily-reports/2026-11-19')).body
    assert.ok(report.rows.length > 0)
    // Older demo reports have daily rows but no stored hourly points.
    await db.query("update daily_reports set demo_hourly_load = null where report_date = '2026-11-19'")
    const repeat = await request('/daily-reports/test-data', 'POST', { endDate: '2026-11-19' })
    assert.equal(repeat.body.created, 0); assert.equal(repeat.body.skipped, 14); assert.equal(repeat.body.incidents, 0)
    assert.deepEqual((await request('/daily-reports/2026-11-19')).body, report)
    assert.equal((await request('/analytics/report-data')).body.demoHourly, true)
    assert.equal((await db.query('select count(distinct report_date)::int as count from daily_reports')).rows[0].count, 14)
    assert.ok((await db.query('select count(distinct temperature)::int as count from daily_report_rows')).rows[0].count > 10)
    const saved = await request('/configuration-data', 'PUT', { sections: [{
      id: 'statistics_device_metric_thresholds', title: 'Устройства', description: 'Тест',
      payload: { cards: ['temperature', 'voltage', 'current', 'power'].map((id) => ({ id: `device-${id}`, values: { min: '10', average: '30', max: '80', critical: '95' } })) },
    }] })
    assert.equal(saved.status, 200)
    // Exercise the alarm -> repair -> service-request cycle and preserve non-selected analytics links.
    const alarm = (await db.query('select id from alarms limit 1')).rows[0].id
    const repair = (await db.query('select id from repairs limit 1')).rows[0].id
    const serviceRequest = (await db.query("insert into service_requests (external_key, number, title) values ('backup-test', 'TEST-RESTORE', 'Проверка восстановления') returning id")).rows[0].id
    await db.query('update alarms set repair_id=$2,service_request_id=$3 where id=$1', [alarm, repair, serviceRequest])
    await db.query('update service_requests set repair_id=$2 where id=$1', [serviceRequest, repair])
    await db.query('update repairs set alarm_id=$2,service_request_id=$3 where id=$1', [repair, alarm, serviceRequest])
    const originalRepair = (await db.query('select reason from repairs where id=$1', [repair])).rows[0].reason
    const originalDevice = (await db.query('select id,name from devices limit 1')).rows[0]
    const dailyLinks = (await db.query('select count(device_id)::int as count from daily_report_rows')).rows[0].count
    const backup = await request('/reserves', 'POST', { presetId: 'basic', clientPayload: { constructorScheme: { test: 'saved scheme' } } })
    assert.equal(backup.status, 201, JSON.stringify(backup.body))
    await db.query("update configuration_data_sections set title='Changed after backup'")
    await db.query("update repairs set reason='Changed after backup' where id=$1", [repair])
    await db.query("update devices set name='Changed after backup' where id=$1", [originalDevice.id])
    const restored = await request('/reserves/apply-latest', 'POST')
    assert.equal(restored.status, 200, JSON.stringify(restored.body))
    assert.deepEqual(restored.body.clientPayload.constructorScheme, { test: 'saved scheme' })
    assert.equal((await db.query('select name from devices where id=$1', [originalDevice.id])).rows[0].name, originalDevice.name)
    assert.equal((await db.query('select reason from repairs where id=$1', [repair])).rows[0].reason, originalRepair)
    assert.equal((await db.query('select repair_id from alarms where id=$1', [alarm])).rows[0].repair_id, repair)
    assert.equal((await db.query('select repair_id from service_requests where id=$1', [serviceRequest])).rows[0].repair_id, repair)
    assert.equal((await db.query('select count(device_id)::int as count from daily_report_rows')).rows[0].count, dailyLinks)
    const fullBackup = await request('/reserves', 'POST', { presetId: 'full' })
    assert.equal(fullBackup.status, 201)
    const fullRestore = await request('/reserves/apply-latest', 'POST')
    assert.equal(fullRestore.status, 200, JSON.stringify(fullRestore.body))
    assert.equal((await db.query('select repair_id from alarms where id=$1', [alarm])).rows[0].repair_id, repair)
    assert.equal((await db.query('select count(*)::int as count from daily_report_rows')).rows[0].count, dailyLinks)
    const analyticsBackup = await request('/reserves', 'POST', { presetId: 'analytics' })
    assert.equal(analyticsBackup.status, 201)
    assert.ok(analyticsBackup.body.manifest.find((item) => item.name === 'daily_report_rows').rows > 1000)
    const file = path.join(reserveDir, analyticsBackup.body.relativePath)
    const snapshot = JSON.parse(await readFile(file, 'utf8'))
    assert.equal(snapshot.database.daily_report_rows.length, dailyLinks)
    snapshot.database.configuration_data_sections[0].updated_by = '00000000-0000-4000-8000-000000000001'
    await writeFile(file, JSON.stringify(snapshot))
    await db.query("update configuration_data_sections set title='Rollback marker'")
    assert.equal((await request('/reserves/apply-latest', 'POST')).status, 500)
    assert.equal((await db.query('select title from configuration_data_sections limit 1')).rows[0].title, 'Rollback marker')
    assert.equal((await db.query('select count(*)::int as count from daily_report_rows')).rows[0].count, dailyLinks)

  } finally {
    if (server) await new Promise((resolve) => server.close(resolve))
    await rm(reserveDir, { recursive: true, force: true })
    await db.end(); await admin.query(`drop database "${name}" with (force)`); await admin.end()
  }
})
