import assert from 'node:assert/strict'
import test from 'node:test'
import pg from 'pg'
import { config } from '../src/config.ts'

test(
  'durable analytics queue: slots, deduplication, nonblocking execution, recovery and failure',
  {
    skip: process.env.ANALYTICS_TEST_DB !== 'true',
  },
  async () => {
    const source = new URL(config.databaseUrl)
    assert.ok(
      ['localhost', '127.0.0.1', '[::1]'].includes(source.hostname),
      'Tests require local PostgreSQL',
    )
    const admin = new pg.Pool({ connectionString: source.toString() })
    const name = `ascm_analytics_test_${process.pid}_${Date.now()}`
    await admin.query(`create database "${name}"`)
    source.pathname = `/${name}`
    config.databaseUrl = source.toString()
    config.cloudflareAccountId = 'synthetic-account'
    config.openrouterApiKey = ''
    config.cloudflareApiToken = 'synthetic-test-key'
    const { db } = await import('../src/db.ts')
    try {
      const { schemaSql } = await import('../src/schema.ts')
      await db.query(schemaSql)
      const { statisticsAiPartsSql } = await import('../src/modules/analytics/analysis-parts.ts')
      await db.query(statisticsAiPartsSql)
      const {
        statisticsAiJobsSql,
        statisticsSchedule,
        enqueueStatisticsAi,
        getStatisticsAiStatus,
        processStatisticsAiJob,
      } = await import('../src/modules/analytics/ai-jobs.ts')
      await db.query(statisticsAiJobsSql)
      assert.equal(
        statisticsSchedule(new Date('2026-11-03T20:59:59Z')).nextRunAt,
        '2026-11-03T21:00:00.000Z',
      )
      assert.equal(
        statisticsSchedule(new Date('2026-11-03T21:00:00Z')).nextRunAt,
        '2026-11-04T00:00:00.000Z',
      )
      config.cloudflareApiToken = ''
      assert.equal((await getStatisticsAiStatus()).configured, false)
      await assert.rejects(() => enqueueStatisticsAi('manual'), /CLOUDFLARE_API_TOKEN/)
      config.cloudflareApiToken = 'synthetic-test-key'
      assert.equal((await getStatisticsAiStatus()).configured, true)
      const first = await enqueueStatisticsAi('manual')
      assert.equal(first.job.status, 'queued')
      assert.equal((await enqueueStatisticsAi('manual')).job.id, first.job.id)
      let release
      const gate = new Promise((resolve) => {
        release = resolve
      })
      let entered
      const started = new Promise((resolve) => {
        entered = resolve
      })
      let calls = 0
      const runner = async () => {
        calls++
        entered()
        await gate
        const result =
          await db.query(`insert into statistics_ai_analyses (period_start, period_end, status, model)
        values (current_date,current_date,'completed','synthetic') returning id`)
        return result.rows[0]
      }
      const work = processStatisticsAiJob(runner)
      await started
      assert.equal((await getStatisticsAiStatus()).job.status, 'running')
      await processStatisticsAiJob(runner)
      assert.equal(calls, 1, 'Second worker must not run the same job')
      release()
      await work
      assert.equal((await getStatisticsAiStatus()).job.status, 'completed')
      const second = await enqueueStatisticsAi('manual')
      assert.notEqual(
        second.job.id,
        first.job.id,
        'A completed run must never be reused for a manual refresh',
      )
      await processStatisticsAiJob(async () => {
        throw new Error('synthetic provider unavailable')
      })
      assert.equal((await getStatisticsAiStatus()).job.status, 'failed')
      assert.match(
        (await getStatisticsAiStatus()).job.errorMessage,
        /synthetic provider/,
      )
      await enqueueStatisticsAi('scheduled')
      await processStatisticsAiJob(runner)
      assert.equal(
        (await enqueueStatisticsAi('scheduled')).job,
        null,
        'Each scheduled slot runs once',
      )
      const orphan = await enqueueStatisticsAi('manual')
      await db.query(
        `update statistics_ai_jobs set status='running',attempts=1 where id=$1`,
        [orphan.job.id],
      )
      await processStatisticsAiJob(runner)
      assert.equal((await getStatisticsAiStatus()).job.status, 'completed')
      assert.equal(
        (
          await db.query(
            'select attempts from statistics_ai_jobs where id=$1',
            [orphan.job.id],
          )
        ).rows[0].attempts,
        2,
      )
    const exhausted = await enqueueStatisticsAi('manual')
    await db.query(`update statistics_ai_jobs set status='running',attempts=3 where id=$1`, [exhausted.job.id])
    const callsBeforeRecovery = calls
    await processStatisticsAiJob(runner)
    assert.equal((await getStatisticsAiStatus()).job.status, 'failed')
    assert.equal(calls, callsBeforeRecovery, 'Exhausted orphan must not run again')
    const { runStatisticsAiAnalysis } = await import(
        '../src/modules/analytics/ai-statistics.ts'
      )
      await assert.rejects(() => runStatisticsAiAnalysis('manual'), /Нет строк/)
      const report = (
        await db.query(
          `insert into daily_reports (report_date,completion_status) values (current_date,'ready') returning id`,
        )
      ).rows[0]
      await db.query(
        `insert into daily_report_rows (report_id, inventory_number, device_name, device_type, substation_code, substation_name,
      temperature,voltage,current_value,power,metrics) values ($1,'synthetic-1','ЛВ 1','feeder','ТП №1','ТП №1',35,600,100,1.5,'{"custom_metric":42,"device-power":1.5,"device-voltage":610}')`,
        [report.id],
      )
      const fetchOriginal = globalThis.fetch
      const requests = []
      const valid = {
        devices: { 'synthetic-1': { assessment: 'Параметры проверены', level: 'low', riskIndex: 5, factors: [], recommendations: ['Продолжить наблюдение'], forecast: { powerDay: null, temperatureDay: null, explanation: 'Недостаточно истории' }, repairNeeded: false } },
        stationForecast: { forecastHour: null, forecastDay: null, forecastWeek: null, forecastMonth: null, explanation: 'Недостаточно истории' },
      }

      try {
        globalThis.fetch = async (url, options) => {
          assert.equal(url, 'https://api.cloudflare.com/client/v4/accounts/synthetic-account/ai/v1/chat/completions')
          assert.equal(options.headers.Authorization, 'Bearer synthetic-test-key')
          requests.push(JSON.parse(options.body))
          return Response.json({
            choices: [
              {
                finish_reason: 'stop',
                message: {
                  content: JSON.stringify(requests.length === 1 ? {} : valid),
                },
              },
            ],
          })
        }
        const result = await runStatisticsAiAnalysis('manual')
        assert.equal(result.status, 'completed')
        assert.equal(
          requests.length,
          2,
          'Incomplete JSON must retry rather than becoming a fabricated report',
        )
        assert.equal(requests[0].max_completion_tokens, 8192)
        assert.equal(requests[0].model, '@cf/meta/llama-3.1-8b-instruct-fp8-fast')
        assert.equal(requests[0].reasoning, undefined)
        assert.equal(requests[0].response_format.type, 'json_schema')
        assert.deepEqual(requests[0].response_format.json_schema.properties.devices.required, ['synthetic-1'])
        assert.equal(
          JSON.parse(requests[0].messages[1].content.split('\n')[1]).latestDevices[0].metrics
            .custom_metric,
          42,
        )
        const device = JSON.parse(requests[0].messages[1].content.split('\n')[1]).latestDevices[0]
        assert.equal(device.power, 1.5)
        assert.equal(device.voltage, 600)
        assert.equal(device.metrics['device-power'], undefined, 'Remove only exact duplicate standard metrics')
        assert.equal(device.metrics['device-voltage'], 610, 'Keep conflicting metric values for quality checks')
        const beforeResume = requests.length
        await runStatisticsAiAnalysis('manual')
        assert.equal(requests.length, beforeResume, 'Unchanged completed parts must be reused from PostgreSQL')
        await db.query("update daily_report_rows set temperature = 36 where inventory_number = 'synthetic-1'")
        globalThis.fetch = async () =>
          Response.json(
            { success: false, errors: [{ code: 3036, message: 'synthetic Cloudflare quota failure' }] },
            { status: 503 },
          )
        await assert.rejects(
          () => runStatisticsAiAnalysis('manual'),
          /synthetic Cloudflare quota failure/,
        )
        assert.equal(
          (
            await db.query(
              `select count(*)::int as n from statistics_ai_snapshots`,
            )
          ).rows[0].n,
          2,
          'Provider failure must not save fallback snapshots',
        )
      } finally {
        globalThis.fetch = fetchOriginal
      }
    } finally {
      await db.end()
      await admin.query(`drop database "${name}" with (force)`)
      await admin.end()
    }
  },
)
