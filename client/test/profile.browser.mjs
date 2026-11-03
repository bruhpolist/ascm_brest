import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { defaultNotificationSettings } from '../src/pages/profile/model/notification-settings.ts'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const origin = process.env.TEST_ORIGIN ?? 'http://127.0.0.1:4178'
const out = process.env.REVIEW_OUTPUT ?? '/tmp/ascm-profile-review'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE,
  headless: true,
})
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: 'reduce',
})
await page.routeWebSocket('**/ws', (ws) => ws.close())
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const writes = []
let account = {
  fullName: 'Мария Петрова',
  email: 'review@example.test',
  avatarUrl: null,
  roleName: 'Инженер',
  roleDescription: 'Работа с назначенными ремонтами.',
  permissions: { Устройства: ['view'], Аварии: ['view', 'edit'] },
}
let workspace = {
  alarmsAutoRefresh: true,
  alarmsCloseConfirmation: 'critical',
  alarmsCriticalSound: true,
  alarmsDefaultSort: 'criticality',
  alarmsExpandTimeline: false,
  repairsAutoFilterInProgress: false,
  repairsCommentTemplate: '',
  repairsHideCompletedOlderThanDays: 30,
  repairsNotificationScope: 'mine',
  repairsNotifyBeforeMinutes: 10,
  repairsShowMineFirst: true,
  repairsStartNotificationsEnabled: false,
  shiftEnd: '20:00',
  shiftEventPriorities: ['Критичная', 'Высокая'],
  shiftOnlyMyAlarms: false,
  shiftOnlyMyRepairs: false,
  shiftStart: '08:00',
  workDays: [1, 2, 3, 4, 5],
}
let notifications = {
  ...structuredClone(defaultNotificationSettings),
  subscribedAlarmIds: ['subscription-kept'],
}
let failSave = false
let failWorkspaceLoad = false
let reads = 0
const date = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/Minsk',
}).format(new Date())
let repairs = [
  {
    id: 'repair-1',
    equipment: 'ЛВ 1',
    substation: 'ТП №1',
    date,
    time: '09:00-12:00',
    repairType: 'Плановое обслуживание',
    priority: 'Высокий',
    reason: 'Проверить соединения',
    impact: 'Без отключения',
    duration: '3 ч',
    status: 'in-progress',
    executorName: 'Мария Петрова',
    commentsCount: 0,
  },
]
let events = [
  {
    id: 'event-1',
    alarmId: 'alarm-1',
    repairId: null,
    title: 'Изменился статус аварии',
    message: 'Проверьте оборудование на подстанции.',
    createdAt: new Date().toISOString(),
    status: 'unread',
    priority: 'Критичная',
    notificationType: 'alarm_updated',
  },
]
await page.route('**/api/**', async (route) => {
  const request = route.request(),
    url = new URL(request.url()),
    path = url.pathname.replace(/^\/api/, '')
  if (!url.pathname.startsWith('/api/')) return route.continue()
  let body = {},
    status = 200
  if (path === '/auth/me')
    body = {
      user: {
        id: 'review-user',
        email: account.email,
        firstName: 'Мария',
        lastName: 'Петрова',
        position: 'Инженер',
      },
    }
  else if (path === '/profile') {
    if (request.method() === 'PATCH') {
      const data = request.postDataJSON()
      writes.push({ endpoint: path, data })
      account = { ...account, ...data }
      body = {
        user: {
          firstName: data.fullName.split(' ')[0],
          lastName: data.fullName.split(' ').slice(1).join(' '),
          avatarUrl: data.avatarUrl,
        },
      }
    } else body = account
  } else if (path === '/profile/password') {
    writes.push({ endpoint: path })
    body = { success: true }
  } else if (path === '/profile/workspace-settings') {
    if (request.method() === 'PUT') {
      workspace = request.postDataJSON()
      writes.push({ endpoint: path, data: workspace })
    }
    body = workspace
    if (failWorkspaceLoad && request.method() === 'GET') {
      status = 503
      body = { message: 'Тест: настройки временно недоступны' }
    }
  } else if (path === '/profile/notification-settings') {
    if (request.method() === 'PUT') {
      if (failSave) {
        status = 503
        body = { message: 'Тест: не удалось сохранить уведомления' }
      } else {
        notifications = request.postDataJSON()
        writes.push({ endpoint: path, data: notifications })
        body = notifications
      }
    } else body = notifications
  } else if (path === '/profile/repairs') body = repairs
  else if (path === '/profile/notifications') {
    const type = url.searchParams.get('type'),
      onlyUnread = url.searchParams.get('status') === 'unread'
    body = {
      items: events.filter(
        (e) =>
          (!onlyUnread || e.status === 'unread') &&
          (!type ||
            type === 'all' ||
            (type === 'alarms' && e.notificationType.startsWith('alarm'))),
      ),
      unreadCount: events.filter((e) => e.status === 'unread').length,
    }
  } else if (path.endsWith('/read')) {
    reads++
    events = events.map((e) => ({ ...e, status: 'read' }))
    body = { unreadCount: 0 }
  } else if (path === '/repairs/repair-1/comments') body = []
  else if (path === '/repairs/repair-1' && request.method() === 'PUT') {
    repairs = [request.postDataJSON()]
    writes.push({ endpoint: path })
    body = repairs[0]
  } else if (path.includes('notifications') || path.includes('warnings'))
    body = []
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET,POST,PUT,PATCH,OPTIONS',
      'access-control-allow-headers': 'content-type',
    },
  })
})
const nav = page.getByRole('navigation', { name: 'Разделы личного кабинета' })
async function section(name) {
  await nav
    .getByRole('button', { name: new RegExp('^' + name + '(?:$| )') })
    .click()
}
await page.goto(origin + '/#/profile')
await page.getByText('Назначенные мне ремонты', { exact: true }).waitFor()
await page.locator('.pc-repair-row').waitFor()
await page.screenshot({ path: out + '/day-1440.png', fullPage: true })

await section('Календарь')
await page.locator('.pc-calendar-repair').click()
await page.getByText('Комментарии', { exact: true }).waitFor()
await page.getByRole('button', { name: 'Завершить', exact: true }).click()
await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
assert.equal(repairs[0].status, 'completed')
await section('События')
await page.locator('.pc-event').waitFor()
await page.locator('.pc-event').hover()
assert.equal(reads, 0, 'Hover must not mark notifications read')
await page
  .getByRole('button', { name: 'Отметить прочитанным', exact: true })
  .click()
await page
  .getByText('Непрочитанных во всём аккаунте: 0.', { exact: false })
  .waitFor()
assert.equal(reads, 1)
assert.match(
  await page.getByRole('link', { name: 'Открыть аварию' }).getAttribute('href'),
  /alarmId=alarm-1/,
)

await section('Профиль')
await page
  .getByLabel('Имя и фамилия', { exact: true })
  .fill('Мария Петрова Новая')
await page
  .getByRole('button', { name: 'Сохранить профиль', exact: true })
  .click()
await page.getByText('Профиль сохранён', { exact: true }).waitFor()
await page.locator('input[type=file]').setInputFiles({
  name: 'avatar.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    'base64',
  ),
})
await page.getByRole('button', { name: 'Сдвинуть вправо', exact: true }).click()
await page
  .getByRole('button', { name: 'Применить фотографию', exact: true })
  .click()
await page
  .getByRole('button', { name: 'Сохранить профиль', exact: true })
  .click()
await page.getByText('Профиль сохранён', { exact: true }).waitFor()
assert.match(account.avatarUrl, /^data:image\/jpeg;base64,/)
await page.getByLabel('Текущий пароль', { exact: true }).fill('synthetic-old')
await page.getByLabel('Новый пароль', { exact: true }).fill('synthetic-new')
await page
  .getByLabel('Повторите новый пароль', { exact: true })
  .fill('different')
await page.getByRole('button', { name: 'Изменить пароль', exact: true }).click()
await page
  .getByText('Новый пароль и подтверждение не совпадают', { exact: true })
  .waitFor()
assert.equal(writes.filter((w) => w.endpoint === '/profile/password').length, 0)
await page
  .getByLabel('Повторите новый пароль', { exact: true })
  .fill('synthetic-new')
await page.getByRole('button', { name: 'Изменить пароль', exact: true }).click()
await page.getByText('Пароль изменён', { exact: true }).waitFor()

await section('Уведомления')
await page.getByText('Быстрая настройка по моей роли', { exact: true }).click()
await page
  .getByRole('button', {
    name: 'Подставить рекомендуемые события',
    exact: true,
  })
  .click()
failSave = true
await page
  .getByRole('button', { name: 'Сохранить изменения', exact: true })
  .click()
await page
  .getByText('Тест: не удалось сохранить уведомления', { exact: true })
  .waitFor()
failSave = false
await page
  .getByRole('button', { name: 'Сохранить изменения', exact: true })
  .click()
await page
  .getByRole('status')
  .filter({ hasText: 'Изменения сохранены' })
  .waitFor()
assert.deepEqual(notifications.subscribedAlarmIds, ['subscription-kept'])

await section('Рабочие настройки')
await page.getByLabel('Начало смены', { exact: true }).fill('10:30')
await section('Профиль')
await section('Рабочие настройки')
assert.equal(
  await page.getByLabel('Начало смены', { exact: true }).inputValue(),
  '10:30',
  'Draft must survive navigation',
)
await page
  .getByRole('button', { name: 'Сохранить изменения', exact: true })
  .click()
await page
  .getByRole('status')
  .filter({ hasText: 'Изменения сохранены' })
  .waitFor()
assert.equal(workspace.shiftStart, '10:30')
await page.reload()
await page.getByLabel('Начало смены', { exact: true }).waitFor()
await page.waitForFunction(
  () =>
    [...document.querySelectorAll('label.pc-field')]
      .find((label) => label.textContent.includes('Начало смены'))
      ?.querySelector('input')?.value === '10:30',
)

const geometry = []
for (const width of [1440, 1024, 768, 390, 320]) {
  await page.setViewportSize({ width, height: 900 })
  for (const name of [
    'Мой день',
    'Календарь',
    'События',
    'Профиль',
    'Уведомления',
    'Рабочие настройки',
  ]) {
    await section(name)
    await page.waitForTimeout(60)
    const sizes = await page.evaluate(() => ({
      width: innerWidth,
      scroll: document.documentElement.scrollWidth,
    }))
    geometry.push({ width, name, ...sizes })
    if (width === 1440)
      await page.screenshot({
        path: out + '/' + name + '-1440.png',
        fullPage: true,
      })
    assert.ok(sizes.scroll <= width + 1, JSON.stringify({ name, ...sizes }))
  }
  if (width === 1440 || width === 390)
    await page.screenshot({
      path: out + '/workspace-' + width + '.png',
      fullPage: true,
    })
}
await page.getByRole('button', { name: 'Меню', exact: false }).click()
assert.equal(
  await page
    .getByRole('navigation', { name: 'Основная навигация' })
    .isVisible(),
  true,
)
await page.getByRole('button', { name: 'Меню', exact: false }).click()
assert.equal(
  await page
    .getByRole('navigation', { name: 'Основная навигация' })
    .isVisible(),
  false,
)
failWorkspaceLoad = true
await page.reload()
await page
  .getByRole('alert')
  .filter({ hasText: 'Тест: настройки временно недоступны' })
  .waitFor()
assert.equal(
  await page
    .getByRole('button', { name: 'Сохранить изменения', exact: true })
    .isDisabled(),
  true,
)
failWorkspaceLoad = false
await page
  .getByRole('button', { name: 'Повторить загрузку', exact: true })
  .click()
await page
  .getByLabel('Начало смены', { exact: true })
  .waitFor({ state: 'visible' })
await page.getByLabel('Начало смены', { exact: true }).fill('11:00')
assert.equal(
  await page
    .getByRole('button', { name: 'Сохранить изменения', exact: true })
    .isEnabled(),
  true,
)
await page
  .getByRole('button', { name: 'Отменить изменения', exact: true })
  .click()
await page.setViewportSize({ width: 320, height: 667 })
await section('Профиль')
await page.locator('input[type=file]').setInputFiles({
  name: 'avatar.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    'base64',
  ),
})
await page
  .getByRole('dialog', { name: 'Настроить фотографию', exact: true })
  .waitFor()
const dialogBox = await page
  .getByRole('dialog', { name: 'Настроить фотографию', exact: true })
  .boundingBox()
assert.ok(dialogBox.x >= 0 && dialogBox.x + dialogBox.width <= 321)
await page
  .getByRole('button', { name: 'Применить фотографию', exact: true })
  .focus()
await page.keyboard.press('Tab')
assert.equal(
  await page
    .getByRole('button', { name: 'Закрыть', exact: true })
    .evaluate((el) => el === document.activeElement),
  true,
)
await page.keyboard.press('Escape')
await page
  .getByRole('dialog', { name: 'Настроить фотографию', exact: true })
  .waitFor({ state: 'hidden' })
await page.setViewportSize({ width: 812, height: 390 })
for (const name of [
  'Мой день',
  'Календарь',
  'События',
  'Профиль',
  'Уведомления',
  'Рабочие настройки',
]) {
  await section(name)
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    'Landscape must not overflow horizontally',
  )
}
repairs = repairs.map((repair) => ({ ...repair, status: 'planned' }))
await section('Календарь')
await page.locator('.pc-calendar-repair').click()
await page.getByRole('button', { name: 'В работу', exact: true }).click()
await page.getByRole('button', { name: 'Завершить', exact: true }).waitFor()
assert.equal(
  repairs[0].status,
  'in-progress',
  'An assigned personal repair must be startable',
)
await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
assert.deepEqual(errors, [])
writeFileSync(
  out + '/result.json',
  JSON.stringify(
    {
      geometry,
      errors,
      profileSaved: true,
      passwordValidation: true,
      notificationsExplicitRead: true,
      subscriptionsPreserved: true,
      workspaceDraftAndSave: true,
      errorRecovery: true,
    },
    null,
    2,
  ),
)
console.log(
  'Profile: all six sections at 320–1440px, profile/password, settings persistence, explicit read, error recovery: passed',
)
await browser.close()
