import assert from 'node:assert/strict'
import { test } from 'node:test'
import express from 'express'
import http from 'node:http'
import { once } from 'node:events'
import { mqttAiScheduleSlot, mqttAiScheduleHours } from '../../src/modules/mqtt/analytics/jobs.ts'

test('Minsk schedule covers midnight and each three-hour boundary without timezone drift', () => {
  assert.deepEqual(mqttAiScheduleHours, [0,3,6,9,12,15,18,21])
  assert.equal(mqttAiScheduleSlot(new Date('2026-10-22T23:59:59+03:00')).toISOString(), '2026-10-22T18:00:00.000Z')
  assert.equal(mqttAiScheduleSlot(new Date('2026-10-23T00:00:00+03:00')).toISOString(), '2026-10-22T21:00:00.000Z')
  assert.equal(mqttAiScheduleSlot(new Date('2026-10-23T03:00:01+03:00')).toISOString(), '2026-10-23T00:00:00.000Z')
})

test('durable queue deduplicates scopes/slots, completes asynchronously, restores leases and exposes failures', {skip: process.env.MQTT_TEST_DB !== 'true'}, async () => {
  const { db }=await import('../../src/db.ts')
  const { config }=await import('../../src/config.ts')
  const { mqttAiJobsMigrationSql }=await import('../../src/modules/mqtt/analytics/jobs-schema.ts')
  const { enqueueMqttAi,enqueueMqttAiScheduledSlot,processNextMqttAiJob,getMqttAiStatus,saveMqttAiSchedule }=await import('../../src/modules/mqtt/analytics/jobs.ts')
  const { mqttAnalyticsRouter }=await import('../../src/modules/mqtt/analytics/router.ts')
  const connection=await db.connect(), originalQuery=db.query, originalConnect=db.connect, originalKey=config.openRouterApiKey
  let server
  try {
    await connection.query(`create temp table mqtt_ai_analyses(id bigserial primary key,model text,result jsonb,created_at timestamptz default now(),source_until timestamptz,source_last_at timestamptz);
      insert into mqtt_ai_analyses(model,result,source_until,source_last_at) values('mock','{"summary":"ready"}',now(),now());`)
    await connection.query(mqttAiJobsMigrationSql.replaceAll('create table if not exists ', 'create temp table '))
    db.query=(...args)=>connection.query(...args)
    db.connect=async()=>({query:(sql,...args)=>connection.query(sql.replaceAll('22102026, 1010','22102026, 991010'),...args),release:()=>{}})
    config.openRouterApiKey='test-only'
    const options={period:'day',forecastMinutes:60}, weather={latitude:52.1,longitude:23.73,coLocated:true}
    const [first,duplicate]=await Promise.all([enqueueMqttAi(options,weather,'manual'),enqueueMqttAi(options,weather,'manual')])
    assert.equal(first.job.id,duplicate.job.id)
    assert.equal(first.job.status,'queued')
    let releaseWork
    const work=processNextMqttAiJob(async (received,location,force)=>{
      assert.deepEqual(received,options);assert.deepEqual(location,weather);assert.equal(force,true)
      await new Promise(resolve=>{releaseWork=resolve});return {id:'1'}
    })
    for(let retries=0;!releaseWork && retries<1000;retries++) await new Promise(resolve=>setTimeout(resolve,1))
    assert(releaseWork,'isolated test worker must acquire its lease')
    assert.equal((await getMqttAiStatus(options)).job.status,'running')
    await processNextMqttAiJob(async()=>assert.fail('second concurrent worker must not run'))
    releaseWork();await work
    const ready=await getMqttAiStatus(options)
    assert.equal(ready.job.status,'completed');assert.equal(ready.report.model,'mock')
    assert.equal((await connection.query('select weather_request from mqtt_ai_jobs where id=$1',[first.job.id])).rows[0].weather_request,null)
    await saveMqttAiSchedule({enabled:true,weatherLocation:weather})
    const slot=new Date('2026-10-22T12:01:00Z')
    const scheduled=await enqueueMqttAiScheduledSlot(slot)
    const repeated=await enqueueMqttAiScheduledSlot(new Date('2026-10-22T14:59:59Z'))
    assert.equal(scheduled.job.id,repeated.job.id)
    await processNextMqttAiJob(async()=>{throw new Error('provider unavailable')})
    assert.equal((await getMqttAiStatus(options)).job.status,'failed')
    await saveMqttAiSchedule({enabled:false})
    assert.equal(await enqueueMqttAiScheduledSlot(new Date('2026-10-22T15:00:00Z')),undefined)
    const recovery=await enqueueMqttAi({period:'hour',forecastMinutes:15},undefined,'manual')
    await connection.query("update mqtt_ai_jobs set status='running',lease_until=now()+interval '1 hour',attempts=1 where id=$1",[recovery.job.id])
    await processNextMqttAiJob(async()=>({id:'1'}))
    assert.equal((await getMqttAiStatus({period:'hour',forecastMinutes:15})).job.status,'completed')
    // Numeric ordering must keep #17 above #9 despite selecting IDs as text.
    const orderingOptions={period:'hour',forecastMinutes:30,topic:'lora/ordering'}
    await connection.query(`insert into mqtt_ai_jobs(id,period,forecast_minutes,topic,scope_key,trigger_type,status)
      values(9,'hour',30,'lora/ordering','ordering-old','manual','failed'),
            (17,'hour',30,'lora/ordering','ordering-new','manual','queued')`)
    assert.equal((await getMqttAiStatus(orderingOptions)).job.id,'17')
    await connection.query("update mqtt_ai_jobs set status='completed' where id=17")
    const fresh=await enqueueMqttAi(options,weather,'manual')
    assert.notEqual(fresh.job.id,first.job.id)
    assert.equal(fresh.job.status,'queued')
    const app=express();app.use(express.json());app.use('/analytics',mqttAnalyticsRouter)
    server=app.listen(0,'127.0.0.1');await once(server,'listening')
    // No external provider is called: POST returns as soon as the durable job is inserted.
    const response=await new Promise((resolve,reject)=>{
      const req=http.request({hostname:'127.0.0.1',port:server.address().port,path:'/analytics/ai',method:'POST',headers:{'Content-Type':'application/json'}},res=>{let body='';res.on('data',chunk=>{body+=chunk});res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(body)}))})
      req.on('error',reject);req.end(JSON.stringify({period:'week',forecastMinutes:30,allowExternalProcessing:true}))
    })
    assert.equal(response.status,202);assert.equal(response.body.job.status,'queued')
  } finally {
    if(server)await new Promise(resolve=>server.close(resolve))
    db.query=originalQuery;db.connect=originalConnect;config.openRouterApiKey=originalKey
    await connection.query('drop table if exists pg_temp.mqtt_ai_jobs,pg_temp.mqtt_ai_schedule,pg_temp.mqtt_ai_analyses')
    connection.release();await db.end()
  }
})
