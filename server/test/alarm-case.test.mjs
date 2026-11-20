import assert from 'node:assert/strict'
import test from 'node:test'
import pg from 'pg'
import express from 'express'
import { config } from '../src/config.ts'

test(
  'alarm response: persistent optional inspection/repair, evidence-based closure, locking and API permissions',
  {
    skip: process.env.ALARM_TEST_DB !== 'true',
    timeout: 30000,
  },
  async () => {
    const source = new URL(config.databaseUrl)
    assert.ok(
      ['localhost', '127.0.0.1', '[::1]'].includes(source.hostname),
      'Only a local isolated test database is allowed',
    )
    const admin = new pg.Pool({ connectionString: source.toString() })
    const name = `ascm_alarm_test_${process.pid}_${Date.now()}`
    await admin.query(`create database "${name}"`)
    source.pathname = `/${name}`
    config.databaseUrl = source.toString()
    const { db } = await import('../src/db.ts')
    let server
    try {
      const { schemaSql } = await import('../src/schema.ts')
      const { alarmCaseSql } = await import(
        '../src/modules/alarms/case-schema.ts'
      )
      await db.query(schemaSql)
      await db.query(alarmCaseSql)
      await db.query(alarmCaseSql)
      const role = (
        await db.query(
          `insert into roles (name,permissions) values ('Инженер','{"Аварии":["view","close"]}') returning id`,
        )
      ).rows[0]
      const actorRow = (
        await db.query(
          `insert into users (full_name,email,role_id,password_hash) values ('Инженер проверки','case@example.test',$1,'synthetic') returning id`,
          [role.id],
        )
      ).rows[0]
      const actor = {
        id: actorRow.id,
        fullName: 'Инженер проверки',
        email: 'case@example.test',
        position: 'Инженер',
        avatarUrl: null,
        permissions: { Аварии: ['view', 'close'] },
      }
      const reader = { ...actor, permissions: { Аварии: ['view'] } }
      const { respondToAlarm: respond, getAlarmCase: get } = await import(
        '../src/modules/alarms/case-service.ts'
      )
      const alarm = async () =>
        (
          await db.query(
            `insert into alarms (external_key,title,description,priority) values (gen_random_uuid()::text,'Перегрев','Синтетическая проверка','Критичная') returning id`,
          )
        ).rows[0].id
      const note = 'Проверены актуальные показания и состояние оборудования.'
      const rejected = async (fn, status) =>
        assert.rejects(fn, (e) => e.status === status)
      const first = await alarm()
      await rejected(() => respond(first, { action: 'accept' }, reader), 403)
      await rejected(
        () => respond(first, { action: 'comment', note }, actor),
        409,
      )
      await Promise.all([
        respond(first, { action: 'accept' }, actor),
        respond(first, { action: 'accept' }, actor),
      ])
      assert.equal(
        (await get(first, actor)).history.length,
        1,
        'Repeated accept must be idempotent',
      )
      await rejected(() => respond(first, { action: 'close' }, actor), 400)
      await rejected(
        () =>
          respond(
            first,
            { action: 'close', resolution: 'without_repair', note },
            actor,
          ),
        409,
      )
      await respond(
        first,
        { action: 'assess', conditionStatus: 'active', note },
        actor,
      )
      await rejected(
        () =>
          respond(
            first,
            { action: 'close', resolution: 'without_repair', note },
            actor,
          ),
        409,
      )
      await respond(
        first,
        { action: 'assess', conditionStatus: 'restored', note },
        actor,
      )
      const closed = await respond(
        first,
        { action: 'close', resolution: 'without_repair', note },
        actor,
      )
      assert.equal(closed.alarm.status, 'Закрыта')
      assert.equal(closed.alarm.title, 'Перегрев')
      assert.equal(closed.alarm.processStatus, 'closed')
      assert.equal(closed.alarm.resolution, 'without_repair')
      assert.equal(closed.inspection, null)
      assert.equal(closed.repair, null)
      await rejected(
        () =>
          respond(
            first,
            { action: 'assess', conditionStatus: 'active', note },
            actor,
          ),
        409,
      )

      const second = await alarm()
      await respond(second, { action: 'accept' }, actor)
      const dueAt = new Date(Date.now() + 86400000)
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z')
      const attempts = await Promise.allSettled([
        respond(
          second,
          { action: 'inspect', note, dueAt, executorId: actor.id },
          actor,
        ),
        respond(
          second,
          { action: 'inspect', note, dueAt, executorId: actor.id },
          actor,
        ),
      ])
      assert.equal(
        attempts.filter((r) => r.status === 'fulfilled').length,
        1,
        'Only one inspection is allowed despite simultaneous clicks',
      )
      assert.equal(
        (
          await db.query(
            'select count(*)::int as n from service_requests where alarm_id=$1',
            [second],
          )
        ).rows[0].n,
        1,
      )
      await rejected(
        () =>
          respond(
            second,
            {
              action: 'inspection_result',
              note,
              outcome: 'no_fault',
              inspectionConfirmed: false,
            },
            actor,
          ),
        400,
      )
      const inspected = await respond(
        second,
        {
          action: 'inspection_result',
          note,
          outcome: 'no_fault',
          inspectionConfirmed: true,
        },
        actor,
      )
      assert.equal(inspected.inspection.status, 'completed')
      assert.equal(inspected.inspection.act.controlResult, 'passed')
      assert.equal(
        inspected.alarm.status,
        'Принята',
        'Inspection completion must not close the alarm',
      )
      assert.equal(
        inspected.repair,
        null,
        'Inspection must never automatically create repair',
      )
      await respond(
        second,
        { action: 'assess', conditionStatus: 'restored', note },
        actor,
      )
      await respond(
        second,
        { action: 'close', resolution: 'inspection_ok', note },
        actor,
      )

      const third = await alarm()
      await respond(third, { action: 'accept' }, actor)
      await rejected(
        () =>
          respond(
            third,
            { action: 'observe', note, until: '2000-01-01T12:00:00Z' },
            actor,
          ),
        400,
      )
      await respond(third, { action: 'observe', note, until: dueAt }, actor)
      assert.equal((await get(third, actor)).alarm.processStatus, 'observing')
      const plan = {
        action: 'repair',
        note,
        date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        startTime: '10:00',
        endTime: '12:00',
        impact: 'Без отключения остальных участков',
        equipment: 'Датчик проверки',
        substation: 'Объект проверки',
        executorId: actor.id,
      }
      await rejected(
        () => respond(third, { ...plan, endTime: '09:00' }, actor),
        400,
      )
      assert.equal(
        (await db.query('select count(*)::int as n from repairs')).rows[0].n,
        0,
        'Invalid plan must roll back',
      )
      const station = (await db.query("insert into substations (code,name) values ('ТП №1','Тестовая тяговая подстанция') returning id")).rows[0].id
      const device = (await db.query("insert into devices (substation_id,inventory_number,name,type) values ($1,'REPAIR-TEST','МВ 1','Выключатель') returning id", [station])).rows[0].id
      await rejected(() => respond(third, { ...plan, deviceId: device }, actor), 400)
      const planned = await respond(third, { ...plan, substation: 'ТП №1', deviceId: device }, actor)
      assert.equal(planned.repair.equipment, 'МВ 1')
      assert.equal((await db.query('select device_id from repairs where id=$1', [planned.repair.id])).rows[0].device_id, device)
      assert.equal(
        planned.inspection,
        null,
        'A repair must not require an inspection request',
      )
      assert.equal(planned.repair.startTime, '10:00')
      assert.equal(planned.repair.impact, plan.impact)
      await rejected(
        () =>
          respond(
            third,
            { action: 'close', resolution: 'repaired', note },
            actor,
          ),
        409,
      )
      await respond(third, { action: 'repair_start', note }, actor)
      await respond(third, { action: 'assess', conditionStatus: 'restored', note }, actor)
      const finished = await respond(
        third,
        { action: 'repair_complete', note },
        actor,
      )
      assert.equal(finished.repair.status, 'completed')
      assert.equal(finished.alarm.status, 'Принята')
      assert.equal(finished.alarm.conditionStatus, 'unknown', 'Finishing work invalidates the earlier assessment')
      await rejected(() => respond(third, { action: 'close', resolution: 'repaired', note }, actor), 409)
      await respond(
        third,
        { action: 'assess', conditionStatus: 'restored', note },
        actor,
      )
      await respond(
        third,
        { action: 'close', resolution: 'repaired', note },
        actor,
      )

      const fourth = await alarm()
      await respond(fourth, { action: 'accept' }, actor)
      await respond(
        fourth,
        { action: 'inspect', note, dueAt, executorId: actor.id },
        actor,
      )
      await respond(
        fourth,
        { action: 'assess', conditionStatus: 'expected', note },
        actor,
      )
      await rejected(
        () =>
          respond(
            fourth,
            { action: 'close', resolution: 'expected', note },
            actor,
          ),
        409,
      )
      const handedOff = await respond(
        fourth,
        {
          action: 'close',
          resolution: 'expected',
          note,
          openWorkAcknowledged: true,
        },
        actor,
      )
      assert.equal(
        handedOff.inspection.status,
        'accepted',
        'Explicitly retained tasks must not be silently completed',
      )

      const { legacyApiRouter } = await import('../src/routes/legacy-router.ts')
      const { createSession } = await import('../src/auth.ts')
      await db.query(
        'insert into security_settings default values on conflict do nothing',
      )
      const token = await createSession(actor.id)
      const app = express()
      app.use(express.json())
      app.use('/api', legacyApiRouter)
      server = app.listen(0, '127.0.0.1')
      await new Promise((resolve) => server.once('listening', resolve))
      const origin = `http://127.0.0.1:${server.address().port}`
      const headers = {
        Cookie: `${config.authCookieName}=${token}`,
        'Content-Type': 'application/json',
      }
      const apiAlarm = await alarm()
      await respond(apiAlarm, { action: 'accept' }, actor)
      assert.equal(
        (
          await fetch(`${origin}/api/alarms/${apiAlarm}/close`, {
            method: 'POST',
            headers,
            body: '{}',
          })
        ).status,
        400,
        'Legacy close must not bypass resolution requirements',
      )
      assert.equal(
        (await fetch(`${origin}/api/alarms/${apiAlarm}/case`)).status,
        401,
      )
      assert.equal(
        (await fetch(`${origin}/api/alarms/${apiAlarm}/case`, { headers }))
          .status,
        200,
      )
      await respond(
        apiAlarm,
        { action: 'assess', conditionStatus: 'restored', note },
        actor,
      )
      const result = await fetch(`${origin}/api/alarms/${apiAlarm}/close`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ resolution: 'without_repair', note }),
      })
      assert.equal(result.status, 200)
      assert.equal((await get(apiAlarm, actor)).alarm.status, 'Закрыта')
    } finally {
      if (server) await new Promise((resolve) => server.close(resolve))
      await db.end()
      await admin.query(`drop database "${name}" with (force)`)
      await admin.end()
    }
  },
)
