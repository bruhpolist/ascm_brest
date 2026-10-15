import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

const baseUrl = process.env.ASCM_API_BASE_URL ?? 'http://localhost:4000'
const adminLogin = process.env.ASCM_TEST_ADMIN_LOGIN ?? 'petrova@scada.ru'
const adminPassword = process.env.ASCM_TEST_ADMIN_PASSWORD ?? 'dispatcher'

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.headers ?? {}),
    },
  })
  const text = await response.text()
  const body = text ? JSON.parse(text) : null

  return { body, response }
}

async function loginAsAdmin() {
  const { body, response } = await request('/api/auth/login', {
    body: JSON.stringify({ login: adminLogin, password: adminPassword }),
    method: 'POST',
  })

  assert.equal(response.status, 200)
  assert.equal(body.user.email, adminLogin)

  const cookie = response.headers.get('set-cookie')
  assert.ok(cookie, 'login response should set session cookie')

  return cookie.split(';')[0]
}

describe('ASCM API integration smoke', () => {
  it('responds to health checks', async () => {
    const { body, response } = await request('/health')

    assert.equal(response.status, 200)
    assert.equal(body.status, 'ok')
  })

  it('supports admin auth and core protected reads', async () => {
    const cookie = await loginAsAdmin()
    const headers = { cookie }

    const me = await request('/api/auth/me', { headers })
    assert.equal(me.response.status, 200)
    assert.equal(me.body.user.email, adminLogin)

    const users = await request('/api/users', { headers })
    assert.equal(users.response.status, 200)
    assert.ok(Array.isArray(users.body))

    const roles = await request('/api/roles', { headers })
    assert.equal(roles.response.status, 200)
    assert.ok(Array.isArray(roles.body))

    const alarms = await request('/api/alarms', { headers })
    assert.equal(alarms.response.status, 200)
    assert.ok(Array.isArray(alarms.body.items))

    const repairs = await request('/api/repairs', { headers })
    assert.equal(repairs.response.status, 200)
    assert.ok(Array.isArray(repairs.body))
  })
})
