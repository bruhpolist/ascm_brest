import assert from 'node:assert/strict'
import { test } from 'node:test'
import express from 'express'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { WebSocket } from 'ws'
import { once } from 'node:events'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { registerStaticClient } from '../../src/static-client.ts'

test('production serves SPA deep links and cacheable assets without replacing missing API/WS routes', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'ascm-static-'))
  let server
  try {
    await mkdir(path.join(directory, 'assets'))
    await writeFile(path.join(directory, 'index.html'), '<html>synthetic app</html>')
    await writeFile(path.join(directory, 'assets', 'app.js'), 'console.log("synthetic")')
    const app = express(); registerStaticClient(app, directory)
    server = app.listen(0, '127.0.0.1'); await once(server, 'listening')
    const origin = `http://127.0.0.1:${server.address().port}`
    const page = await fetch(`${origin}/profile`)
    assert.equal(page.status, 200); assert((await page.text()).includes('synthetic app'))
    assert.equal(page.headers.get('cache-control'), 'no-store')
    const asset = await fetch(`${origin}/assets/app.js`)
    assert.equal(asset.status, 200); assert(asset.headers.get('cache-control').includes('immutable'))
    for (const route of ['/api/missing', '/ws', '/health/missing', '/assets/missing.js']) assert.equal((await fetch(`${origin}${route}`)).status, 404)
  } finally { if(server)await new Promise(resolve=>server.close(resolve));await rm(directory,{recursive:true,force:true}) }
})

test('fresh production database creates one administrator, no demo users, and preserves password on redeploy', {skip: process.env.DEPLOY_TEST_DB !== 'true', timeout: 30000}, async () => {
  const { config } = await import('../../src/config.ts')
  const { db } = await import('../../src/db.ts')
  const { default: pg } = await import('pg')
  const name = `ascm_deploy_test_${Date.now()}`
  const owner = await db.connect()
  let isolated, processServer, ws
  const original = { query: db.query, connect: db.connect, seed: config.seedDemoData, email: config.bootstrapAdminEmail, password: config.bootstrapAdminPassword }
  try {
    await owner.query(`create database "${name}"`)
    const url = new URL(config.databaseUrl); url.pathname = `/${name}`
    isolated = new pg.Pool({connectionString:url.href})
    db.query = (...args)=>isolated.query(...args); db.connect = ()=>isolated.connect()
    config.seedDemoData = false; config.bootstrapAdminEmail='synthetic-admin@example.com';config.bootstrapAdminPassword='SyntheticAdminPassword1!'
    const { runMigrations } = await import('../../src/migrations.ts')
    const { ensureBootstrapAdmin } = await import('../../src/bootstrap-admin.ts')
    await Promise.all([runMigrations(),runMigrations()])
    await ensureBootstrapAdmin()
    assert.equal((await db.query('select count(*)::int as n from users')).rows[0].n,1)
    assert.equal((await db.query("select count(*)::int as n from schema_migrations where id = '0015_demo_hourly_load'")).rows[0].n,1)
    assert.equal((await db.query("select count(*)::int as n from schema_migrations where id = '0016_statistics_ai_parts'")).rows[0].n,1)
    const saved=(await db.query('select password_hash from users')).rows[0].password_hash
    assert.equal((await db.query('select password_hash=crypt($1,password_hash) as valid from users',[config.bootstrapAdminPassword])).rows[0].valid,true)
    config.bootstrapAdminPassword='DifferentPassword2!'
    await runMigrations();await ensureBootstrapAdmin()
    assert.equal((await db.query('select password_hash from users')).rows[0].password_hash,saved)
    assert.equal((await db.query('select count(*)::int as n from devices')).rows[0].n,0)
    // Run the same compiled entrypoint as the Railway container.
    const reservation=createServer();reservation.listen(0,'127.0.0.1');await once(reservation,'listening')
    const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve))
    const origin=`http://127.0.0.1:${port}`
    processServer=spawn(process.execPath,['dist/index.js'],{cwd:process.cwd(),stdio:'pipe',env:{...process.env,NODE_ENV:'production',DATABASE_URL:url.href,PORT:String(port),SERVE_CLIENT:'true',SEED_DEMO_DATA:'false',AUTH_COOKIE_SECURE:'true',CLIENT_ORIGIN:origin,MQTT_ENABLED:'false',OPENROUTER_API_KEY:'',BOOTSTRAP_ADMIN_PASSWORD:'SyntheticAdminPassword1!'}})
    let output='';processServer.stdout.on('data',chunk=>{output+=chunk});processServer.stderr.on('data',chunk=>{output+=chunk})
    let ready=false
    for(let attempt=0;attempt<100;attempt++) {
      if(processServer.exitCode!==null)assert.fail('compiled production server exited before readiness')
      try {ready=(await fetch(`${origin}/health/db`)).ok;if(ready)break}catch{}
      await new Promise(resolve=>setTimeout(resolve,100))
    }
    assert(ready,'production server must become ready')
    assert.equal((await fetch(`${origin}/profile`)).status,200)
    const login=await fetch(`${origin}/api/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({login:config.bootstrapAdminEmail,password:'SyntheticAdminPassword1!'})})
    assert.equal(login.status,200)
    const cookie=login.headers.get('set-cookie');assert(cookie.includes('Secure'));assert(cookie.includes('HttpOnly'))
    assert.equal((await fetch(`${origin}/api/not-a-real-route`)).status,401)
    const missing=await fetch(`${origin}/api/not-a-real-route`,{headers:{Cookie:cookie.split(';')[0]}})
    assert.equal(missing.status,404);assert(missing.headers.get('content-type').includes('application/json'))
    ws=new WebSocket(`ws://127.0.0.1:${port}/ws`,{headers:{Origin:origin,Cookie:cookie.split(';')[0]}})
    await once(ws,'open',{signal:AbortSignal.timeout(5000)})
    const notification=once(ws,'message',{signal:AbortSignal.timeout(5000)})
    await fetch(`${origin}/api/auth/logout`,{method:'POST',headers:{Cookie:cookie.split(';')[0]}})
    const [message]=await notification
    assert(['auth:changed','sessions:changed','logs:changed'].includes(JSON.parse(String(message)).type))
    ws.close();await once(ws,'close',{signal:AbortSignal.timeout(5000)});ws=null
    assert(!output.includes('SyntheticAdminPassword1!'))
    processServer.kill('SIGTERM');await once(processServer,'exit');processServer=null

  } finally {
    if(ws)ws.terminate()
    if(processServer && processServer.exitCode===null) {processServer.kill('SIGTERM');await once(processServer,'exit')}
    db.query=original.query;db.connect=original.connect;config.seedDemoData=original.seed;config.bootstrapAdminEmail=original.email;config.bootstrapAdminPassword=original.password
    if(isolated)await isolated.end()
    await owner.query(`drop database if exists "${name}"`)
    owner.release();await db.end()
  }
})
