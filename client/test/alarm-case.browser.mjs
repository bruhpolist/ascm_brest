import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
const origin = process.env.TEST_ORIGIN ?? 'http://127.0.0.1:4178'
const out = process.env.REVIEW_OUTPUT ?? '/tmp/ascm-alarm-response'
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
const actor = '00000000-0000-4000-a000-000000000001'
const actions = []
let failNext = false
let readonly = false
let record
function fresh(index = 1) {
  return {
    alarm: {
      id: `10000000-0000-4000-a000-${String(index).padStart(12, '0')}`,
      title: 'Превышение температуры трансформатора',
      description: 'Проверить температуру и состояние оборудования',
      priority: 'Критичная',
      status: 'Активна',
      deviceId: null,
      deviceValue: 'Трансформатор ТП №1',
      parameterLine: 'Температура 90 °C при пороге 85 °C',
      occurredAt: new Date().toISOString(),
      processStatus: 'new',
      conditionStatus: 'unknown',
      assessmentNote: null,
      assessedAt: null,
      observationUntil: null,
      resolution: null,
      resolutionNote: null,
      ownerName: null,
    },
    history: [],
    inspection: null,
    repair: null,
    assignees: [{ id: actor, fullName: 'Мария Петрова' }],
    permissions: { respond: true, close: true },
  }
}
record = fresh()
await page.route('**/api/**', async (route) => {
  const req = route.request(),
    url = new URL(req.url()),
    path = url.pathname.replace(/^\/api/, '')
  if (!url.pathname.startsWith('/api/')) return route.continue()
  let body = {},
    status = 200
  if (path === '/auth/me')
    body = {
      user: {
        id: actor,
        firstName: 'Мария',
        lastName: 'Петрова',
        email: 'review@example.test',
        position: 'Администратор',
      },
    }
  else if (path === '/profile/notifications')
    body = { items: [], unreadCount: 0 }
  else if (path === '/profile/workspace-settings')
    body = {
      alarmsAutoRefresh: false,
      alarmsCriticalSound: false,
      alarmsDefaultSort: 'criticality',
    }
  else if (path === '/alarms')
    body = {
      items: [
        {
          ...record.alarm,
          time: '12:00:00',
          date: '03.11.2026',
          severity: 'Авария',
          accent: 'red',
          timeline: [],
        },
      ],
      count: 1,
      pages: 1,
      summary: {
        active: record.alarm.status === 'Закрыта' ? 0 : 1,
        critical: record.alarm.status === 'Закрыта' ? 0 : 1,
        high: 0,
        medium: 0,
        closedToday: record.alarm.status === 'Закрыта' ? 1 : 0,
      },
    }
  else if (path.endsWith('/case'))
    body = { ...record, permissions: { respond: !readonly, close: !readonly } }
  else if (path.endsWith('/response')) {
    const input = req.postDataJSON()
    if (failNext) {
      status = 503
      body = { message: 'Тест: сохранение временно недоступно' }
      failNext = false
    } else {
      actions.push(input)
      if (input.action === 'accept') {
        record.alarm.status = 'Принята'
        record.alarm.ownerName = 'Мария Петрова'
      }
      if (input.action === 'assess') {
        record.alarm.conditionStatus = input.conditionStatus
        record.alarm.assessmentNote = input.note
        record.alarm.assessedAt = new Date().toISOString()
      }
      if (input.action === 'observe')
        record.alarm.observationUntil = input.until
      if (input.action === 'inspect')
        record.inspection = {
          id: 'inspection',
          number: 'ОС-123',
          status: 'accepted',
          executor: 'Мария Петрова',
          dueLabel: input.dueAt,
          act: {},
          checklist: [],
        }
      if (input.action === 'inspection_result') {
        record.inspection.status = 'completed'
        record.inspection.act = {
          inspectionOutcome: input.outcome,
          inspectionNote: input.note,
        }
      }
      if (input.action === 'repair')
        record.repair = {
          id: 'repair',
          equipment: input.equipment,
          substation: input.substation,
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime,
          executorName: 'Мария Петрова',
          status: 'planned',
          impact: input.impact,
        }
      if (input.action === 'repair_start') record.repair.status = 'in-progress'
      if (input.action === 'repair_complete') record.repair.status = 'completed'
      if (input.action === 'close') {
        record.alarm.status = 'Закрыта'
        record.alarm.resolution = input.resolution
        record.alarm.resolutionNote = input.note
        record.alarm.closedAt = new Date().toISOString()
      }
      record.history.unshift({
        id: String(actions.length),
        action: input.action,
        title:
          input.action === 'close'
            ? 'Обработка завершена'
            : 'Действие сохранено',
        description: input.note ?? 'Сообщение принято',
        actorName: 'Мария Петрова',
        actorRole: 'Диспетчер',
        details: {
          conditionStatus: input.conditionStatus,
          resolution: input.resolution,
          source: input.action === 'assess' ? 'manual' : undefined,
        },
        occurredAt: new Date().toISOString(),
      })
      body = record
    }
  }
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'content-type',
    },
  })
})
const dialog = page.getByRole('dialog', {
  name: 'Превышение температуры трансформатора',
  exact: true,
})
async function open() {
  await page.goto(origin + '/#/alarms?alarmId=' + record.alarm.id)
  await dialog
    .getByRole('button', { name: 'Принять в обработку', exact: true })
    .waitFor()
}
async function accept() {
  await dialog
    .getByRole('button', { name: 'Принять в обработку', exact: true })
    .click()
  await dialog
    .getByRole('button', { name: 'Оценить состояние', exact: true })
    .waitFor()
}
async function note(
  value = 'Проверены актуальные показания и состояние оборудования.',
) {
  await dialog.locator('form textarea').last().fill(value)
}
async function save() {
  await dialog
    .getByRole('button', { name: 'Сохранить действие', exact: true })
    .click()
  await dialog.locator('form').waitFor({ state: 'hidden' })
}
async function assess(value) {
  await dialog
    .getByRole('button', { name: 'Оценить состояние', exact: true })
    .click()
  await dialog
    .getByLabel('Что подтверждено сейчас', { exact: false })
    .selectOption(value)
  await note()
  await save()
}
async function closeCase() {
  await dialog
    .getByRole('button', { name: 'Завершить обработку', exact: true })
    .click()
  await note()
  await dialog
    .getByRole('button', {
      name: 'Зафиксировать результат и завершить',
      exact: true,
    })
    .click()
  await dialog
    .getByRole('heading', { name: 'Устранено без ремонта', exact: true })
    .waitFor()
}

await open()
await page.screenshot({ path: out + '/before-accept.png', fullPage: true })
await accept()
await dialog
  .getByRole('button', { name: 'Завершить обработку', exact: true })
  .click()
assert.equal(
  await dialog
    .getByRole('button', {
      name: 'Зафиксировать результат и завершить',
      exact: true,
    })
    .isDisabled(),
  true,
)
await dialog.getByRole('button', { name: 'Отмена', exact: true }).click()
await dialog
  .getByRole('button', { name: 'Добавить комментарий', exact: true })
  .click()
await note('Комментарий сохраняется после временного сбоя.')
failNext = true
await dialog
  .getByRole('button', { name: 'Сохранить действие', exact: true })
  .click()
await dialog.getByRole('alert').filter({ hasText: 'Тест:' }).waitFor()
assert.equal(
  await dialog.locator('form textarea').inputValue(),
  'Комментарий сохраняется после временного сбоя.',
)
await save()
await assess('restored')
await closeCase()
assert.equal(
  actions.filter((a) => a.action === 'repair' || a.action === 'inspect').length,
  0,
  'Closing without repair must never create work',
)
assert.match(
  page.url(),
  /#\/alarms\?alarmId=/,
  'Workflow must stay on the alarm page',
)
await page.screenshot({
  path: out + '/closed-without-repair.png',
  fullPage: true,
})
await dialog.getByRole('button', { name: /История действий/ }).click()
assert.ok((await dialog.locator('.ac-history > .ac-event').count()) >= 4)
await dialog.getByRole('button', { name: 'Комментарии', exact: true }).click()
assert.equal(await dialog.locator('.ac-history > .ac-event').count(), 1)
await dialog.getByRole('button', { name: 'Сначала новые', exact: true }).click()
await dialog
  .getByRole('button', { name: 'Сначала ранние', exact: true })
  .waitFor()
await dialog.getByRole('button', { name: 'Все события', exact: true }).click()
await dialog.getByText('Оценка пользователя', { exact: true }).waitFor()
for (const width of [1440, 768, 390, 320]) {
  await page.setViewportSize({ width, height: 900 })
  assert.ok(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    'History must fit its dialog',
  )
  await page.screenshot({
    path: out + '/history-' + width + '.png',
    fullPage: true,
  })
}
await page.setViewportSize({ width: 1440, height: 1000 })
await dialog
  .getByRole('button', { name: 'Закрыть обработку аварии', exact: true })
  .click()

record = fresh(2)
await open()
await accept()
await dialog.getByRole('button', { name: /^Назначить осмотр/ }).click()
await dialog
  .getByLabel('Срок осмотра', { exact: false })
  .fill('2030-01-20T12:00')
await note()
await save()
assert.equal(record.repair, null)
await dialog
  .getByRole('button', { name: 'Записать результат осмотра', exact: true })
  .click()
await dialog
  .getByRole('combobox', { name: /^Результат/ })
  .selectOption('no_fault')
await dialog.getByRole('checkbox').check()
await note()
await save()
assert.equal(record.alarm.status, 'Принята')
await dialog
  .getByRole('button', { name: 'Закрыть обработку аварии', exact: true })
  .click()

record = fresh(3)
await open()
await accept()
await dialog.getByRole('button', { name: /^Запланировать ремонт/ }).click()
assert.equal(
  await dialog.getByLabel('Дата работ', { exact: true }).inputValue(),
  '',
)
assert.equal(
  await dialog.getByLabel('Начало (Минск)', { exact: true }).inputValue(),
  '',
)
assert.equal(
  await dialog
    .getByLabel('Влияние работ на систему', { exact: false })
    .inputValue(),
  '',
)
await dialog.getByLabel('Объект / подстанция', { exact: true }).fill('ТП №1')
await dialog.getByLabel('Дата работ', { exact: true }).fill('2030-01-20')
await dialog.getByLabel('Начало (Минск)', { exact: true }).fill('10:00')
await dialog.getByLabel('Окончание (Минск)', { exact: true }).fill('12:00')
await dialog
  .getByLabel('Влияние работ на систему', { exact: false })
  .fill('Без отключения других участков')
await note()
await save()
assert.equal(record.inspection, null)
assert.equal(record.repair.startTime, '10:00')
await dialog.getByRole('button', { name: 'Начать ремонт', exact: true }).click()
await note()
await save()
await dialog
  .getByRole('button', { name: 'Завершить работы', exact: true })
  .click()
await note()
await save()
assert.equal(
  record.alarm.status,
  'Принята',
  'Finishing work must not close alarm',
)

const geometry = []
for (const [width, height] of [
  [1440, 1000],
  [768, 900],
  [390, 844],
  [320, 667],
  [812, 390],
]) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(50)
  const box = await dialog.boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= width + 1)
  assert.ok(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    'Dialog must not overflow horizontally',
  )
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    'Alarm page must not overflow horizontally',
  )
  geometry.push({ width, height, ...box })
  await page.screenshot({
    path: out + '/dialog-' + width + 'x' + height + '.png',
    fullPage: true,
  })
}
await page.keyboard.press('Escape')
await dialog.waitFor({ state: 'hidden' })
readonly = true
record = fresh(4)
await page.goto(origin + '/#/alarms?alarmId=' + record.alarm.id)
await dialog
  .getByText('Принять сообщение может ответственный сотрудник', {
    exact: false,
  })
  .waitFor()
assert.equal(
  await dialog
    .getByRole('button', { name: 'Принять в обработку', exact: true })
    .count(),
  0,
)
assert.deepEqual(errors, [])
writeFileSync(
  out + '/result.json',
  JSON.stringify(
    {
      geometry,
      errors,
      actionKinds: actions.map((a) => a.action),
      optionalWork: true,
      noNavigation: true,
      errorRetry: true,
      readOnly: true,
    },
    null,
    2,
  ),
)
console.log(
  'Alarm UI: optional inspection/repair, guarded closure, retries, readonly, deep links and 320–1440px: passed',
)
await browser.close()
