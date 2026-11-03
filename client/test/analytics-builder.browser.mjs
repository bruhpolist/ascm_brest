const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright')
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { analyticsConstructorWidgetGroups } from '../src/modules/analytics/model/analytics-constants.ts'
const origin = process.env.TEST_ORIGIN ?? 'http://127.0.0.1:4178'
const out = process.env.REVIEW_OUTPUT ?? '/tmp/ascm-analytics-review'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE,
  headless: true,
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.routeWebSocket('**/ws', (ws) => ws.close())
const errors = []
page.on('pageerror', (error) => {
  errors.push(error.message)
  console.log('PAGE ERROR', error.message)
})
let saved
let aiJob = null
let aiRuns = 0
await page.route('**/api/**', async (route) => {
  const url = route.request().url()
  if (!new URL(url).pathname.startsWith('/api/')) return route.continue()
  let body = {}
  if (url.includes('/auth/me'))
    body = {
      user: {
        id: 'visual-test',
        firstName: 'Мария',
        lastName: 'Петрова',
        email: 'visual@example.test',
        position: 'Администратор',
      },
    }
  else if (url.includes('/ai-analysis/latest')) body = null
  else if (url.includes('/ai-analysis/status'))
    body = {
      configured: true,
      job: aiJob,
      schedule: {
        enabled: true,
        timezone: 'Europe/Minsk',
        hours: [0, 3, 6, 9, 12, 15, 18, 21],
        nextRunAt: '2026-11-04T00:00:00Z',
      },
    }
  else if (url.includes('/ai-analysis/run')) {
    aiJob = { id: String(++aiRuns), status: 'queued' }
    body = { job: aiJob }
  } else if (url.includes('analytics/settings')) {
    if (route.request().method() === 'PUT')
      saved = route.request().postDataJSON()
    body = saved ?? {
      enabled: true,
      industry: 'energy',
      visibleTabs: ['overview', 'risks', 'telemetry', 'repairs', 'weather'],
      pages: [
        {
          id: 'dispatch',
          title: 'Диспетчерский обзор',
          tabId: 'overview',
          widgetIds: [
            'summary-current-load',
            'summary-risk',
            'substation-load',
            'feeder-status',
            'load-forecast',
          ],
        },
        {
          id: 'reliability',
          title: 'Надежность и риски',
          tabId: 'risks',
          widgetIds: ['risk-matrix', 'repairs', 'incident-history'],
        },
        {
          id: 'telemetry',
          title: 'Телеметрия и метео',
          tabId: 'telemetry',
          widgetIds: ['telemetry', 'weather', 'warnings'],
        },
      ],
    }
  } else if (url.includes('/weather/brest'))
    body = {
      temperature: -3,
      apparentTemperature: -6,
      humidity: 72,
      windSpeed: 4.2,
      pressure: 755,
      precipitation: 0,
      thunderstorm: false,
      description: 'Облачно',
      hourlyForecast: [],
      week: [],
      location: 'Брест',
      time: '2026-11-03T09:00:00Z',
    }
  else if (url.includes('repairs')) body = []
  else if (url.includes('workspace'))
    body = { workDays: [1, 2, 3, 4, 5], shiftStart: '09:00', shiftEnd: '18:00' }
  else if (url.includes('warnings') || url.includes('notifications')) body = []
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
      'access-control-allow-headers': 'content-type',
    },
  })
})
await page.goto(`${origin}/#/analytics/settings`)
await page.waitForTimeout(1500)
console.log({ url: page.url(), errors })
await page
  .getByRole('heading', { name: 'Настройки аналитики', exact: true })
  .waitFor()
await page.screenshot({ path: `${out}/settings-1440.png`, fullPage: true })
await page.getByRole('button', { name: 'Конструктор', exact: true }).click()
await page.waitForTimeout(700)
await page.screenshot({ path: `${out}/editor-1440.png` })
const geometry = await page.locator('.ab-sidebar').evaluate((el) => ({
  top: el.getBoundingClientRect().top,
  bottom: el.getBoundingClientRect().bottom,
  viewport: innerHeight,
  scroll: el.querySelector('.ab-sidebar-scroll').scrollHeight,
}))
console.log({ geometry })
assert.ok(
  geometry.bottom <= geometry.viewport,
  'desktop sidebar must fit viewport',
)
await page.getByRole('button', { name: 'Каталог', exact: true }).click()
await page.screenshot({ path: `${out}/catalog-1440.png` })
await page.getByRole('button', { name: 'Страницы', exact: true }).click()
await page.locator('.ab-navigation button').nth(1).click()
await page.waitForTimeout(600)
await page.screenshot({ path: `${out}/composites-1440.png` })
const composite = await page
  .locator('[data-widget-id="risk-matrix"] .analytics-widget-surface')
  .evaluate((el) => ({
    height: el.clientHeight,
    scroll: el.scrollHeight,
    children: [...el.querySelector('.risks-tab').children].map((e) => ({
      name: e.className,
      height: e.getBoundingClientRect().height,
    })),
  }))
console.log({ composite })
await page.locator('.ab-navigation button').first().click()
await page.locator('[data-widget-id="load-forecast"] .ab-configure').click()
await page.screenshot({ path: `${out}/inspector-1440.png` })
await page.getByLabel(/^Высота/).selectOption('6')
await page.waitForTimeout(400)
console.log({
  chart: await page
    .locator(
      '[data-widget-id="load-forecast"] .statistics-load-forecast__canvas',
    )
    .evaluate((el) => el.getBoundingClientRect().height),
})
const handle = page.locator(
  '[data-widget-id="load-forecast"] .ab-resize--bottom',
)
await handle.scrollIntoViewIfNeeded()
const box = await handle.boundingBox()
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
await page.mouse.down()
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 100, {
  steps: 6,
})
await page.mouse.up()
await page.waitForTimeout(200)
console.log({ resized: await page.getByLabel(/^Высота/).inputValue() })
await page.getByLabel(/^Ширина/).selectOption('6')
const rightHandle = page.locator(
  '[data-widget-id="load-forecast"] .ab-resize--right',
)
await rightHandle.scrollIntoViewIfNeeded()
const rightBox = await rightHandle.boundingBox()
await page.mouse.move(
  rightBox.x + rightBox.width / 2,
  rightBox.y + rightBox.height / 2,
)
await page.mouse.down()
await page.mouse.move(
  rightBox.x + rightBox.width / 2 + 420,
  rightBox.y + rightBox.height / 2,
  { steps: 6 },
)
await page.mouse.up()
assert.equal(await page.getByLabel(/^Ширина/).inputValue(), '12')
await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
await page.getByText('Изменения сохранены', { exact: true }).waitFor()
console.log({ savedLayout: saved.pages[0].widgetLayouts })
assert.equal(saved.pages[0].widgetLayouts['load-forecast'].heightPx, 508)
await page.getByRole('button', { name: 'Предпросмотр', exact: true }).click()
await page.waitForTimeout(400)
await page.screenshot({ path: `${out}/preview-1440.png`, fullPage: true })
for (const width of [1024, 768, 390, 320]) {
  await page.setViewportSize({ width, height: width < 500 ? 844 : 900 })
  await page.getByRole('button', { name: 'Конструктор', exact: true }).click()
  await page.waitForTimeout(250)
  const overflow = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: innerWidth,
    sidebar: document
      .querySelector('.ab-sidebar')
      .getBoundingClientRect()
      .toJSON(),
  }))
  console.log({ width, overflow })
  assert.ok(overflow.page <= overflow.viewport, `page overflows at ${width}`)
  await page.screenshot({ path: `${out}/editor-${width}.png`, fullPage: true })
}
console.log({ errors })
await page.setViewportSize({ width: 1440, height: 900 })
const groups = analyticsConstructorWidgetGroups.map((g) => ({
  id: g.id,
  title: g.title,
  widgetIds: g.widgets.map((w) => w.id),
}))
saved = {
  enabled: true,
  industry: 'energy',
  visibleTabs: groups.map((g) => g.id),
  pages: groups.map((g) => ({
    id: g.id,
    title: g.title,
    tabId: g.id,
    widgetIds: g.widgetIds,
  })),
}
await page.reload()
await page.getByRole('button', { name: 'Предпросмотр', exact: true }).click()
const categoryResults = []
for (const group of groups) {
  await page.locator('.ab-preview-header select').selectOption(group.id)
  await page.waitForTimeout(350)
  const metrics = await page
    .locator('.analytics-widget-surface')
    .evaluateAll((surfaces) =>
      surfaces.map((el) => ({
        height: el.clientHeight,
        scroll: el.scrollHeight,
        width: el.clientWidth,
        scrollWidth: el.scrollWidth,
      })),
    )
  categoryResults.push({ id: group.id, metrics })
  await page.screenshot({
    path: `${out}/category-${group.id}.png`,
    fullPage: true,
  })
}
console.log({ categoryResults, errors })
console.log(
  'overflowing surfaces',
  JSON.stringify(
    categoryResults.filter((g) =>
      g.metrics.some((m) => m.scrollWidth > m.width + 1),
    ),
  ),
)
assert.ok(
  categoryResults.every((g) =>
    g.metrics.every((m) => m.scrollWidth <= m.width + 1),
  ),
  'widget content must fit its width',
)
await page.getByRole('button', { name: 'Конструктор', exact: true }).click()
await page.getByRole('button', { name: 'Страницы', exact: true }).click()
await page.locator('.ab-navigation button').first().click()
const beforeAdd = await page.locator('.ab-card').count()
await page.getByRole('button', { name: 'Каталог', exact: true }).click()
await page.getByLabel('Найти блок', { exact: true }).fill('История инцидентов')
await page.locator('.ab-catalog section > button').click()
assert.equal(await page.locator('.ab-card').count(), beforeAdd + 1)
await page
  .getByRole('button', { name: 'Отменить изменение', exact: true })
  .click()
assert.equal(await page.locator('.ab-card').count(), beforeAdd)
await page
  .getByRole('button', { name: 'Повторить изменение', exact: true })
  .click()
assert.equal(await page.locator('.ab-card').count(), beforeAdd + 1)
await page.locator('[data-widget-id="incident-history"] .ab-configure').click()
await page.getByRole('button', { name: 'Выше', exact: true }).click()
assert.equal(
  await page.locator('.ab-card').last().getAttribute('data-widget-id'),
  'feeder-status',
)
const beforeCopy = saved.pages.length
await page.getByRole('button', { name: 'Страницы', exact: true }).click()
await page.getByRole('button', { name: 'Копировать', exact: true }).click()
assert.equal(
  await page.locator('.ab-navigation button').count(),
  beforeCopy + 1,
)
await page
  .getByRole('button', { name: 'Отменить изменение', exact: true })
  .click()
assert.equal(await page.locator('.ab-navigation button').count(), beforeCopy)
console.log('add/search/undo/redo/reorder/copy: passed')
await page.emulateMedia({ reducedMotion: 'reduce' })
await page.setViewportSize({ width: 720, height: 450 })
await page.getByRole('button', { name: 'Предпросмотр', exact: true }).click()
assert.ok(
  await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
)
assert.deepEqual(errors, [])
// Reproduce the reported half-width weather/history alignment and append case.
saved = {
  enabled: true,
  industry: 'energy',
  visibleTabs: ['overview'],
  pages: [
    {
      id: 'alignment',
      title: 'Проверка выравнивания',
      tabId: 'overview',
      widgetIds: ['weather', 'incident-history'],
    },
  ],
}
page.on('dialog', (dialog) => dialog.accept())
await page.setViewportSize({ width: 1440, height: 1400 })
await page.reload()
await page.getByRole('button', { name: 'Конструктор', exact: true }).click()
const weather = page.locator('[data-widget-id="weather"]')
const incident = page.locator('[data-widget-id="incident-history"]')
await page.waitForTimeout(1000)
const beforeWeather = await weather.boundingBox()
const beforeIncident = await incident.boundingBox()
const alignmentHandle = weather.locator('.ab-resize--bottom')
await alignmentHandle.scrollIntoViewIfNeeded()
const alignBox = await alignmentHandle.boundingBox()
await page.mouse.move(
  alignBox.x + alignBox.width / 2,
  alignBox.y + alignBox.height / 2,
)
await page.mouse.down()
await page.mouse.move(
  alignBox.x + alignBox.width / 2,
  alignBox.y +
    alignBox.height / 2 +
    (beforeIncident.y + beforeIncident.height) -
    (beforeWeather.y + beforeWeather.height),
  { steps: 8 },
)
const liveWeather = await weather.boundingBox()
await page.mouse.up()
const afterWeather = await weather.boundingBox()
const afterIncident = await incident.boundingBox()
assert.ok(
  Math.abs(afterWeather.height - liveWeather.height) <= 1,
  'releasing resize must not change height',
)
assert.ok(
  Math.abs(
    afterWeather.y +
      afterWeather.height -
      afterIncident.y -
      afterIncident.height,
  ) <= 1,
  'weather and history bottoms must align',
)
await page.getByRole('button', { name: 'Каталог', exact: true }).click()
await page
  .getByLabel('Найти блок', { exact: true })
  .fill('KPI: текущая нагрузка')
await page.locator('.ab-catalog section > button').click()
await page.waitForTimeout(150)
const appended = await page
  .locator('[data-widget-id="summary-current-load"]')
  .boundingBox()
const weatherAfterAdd = await weather.boundingBox()
assert.ok(
  Math.abs(appended.x - weatherAfterAdd.x) <= 1,
  'new row must start at leading edge',
)
await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
await page.getByText('Изменения сохранены', { exact: true }).waitFor()
const exactHeight = saved.pages[0].widgetLayouts.weather.heightPx
await page.reload()
await page.getByRole('button', { name: 'Конструктор', exact: true }).click()
assert.equal(
  await weather
    .locator('.analytics-widget-surface')
    .evaluate((el) => el.clientHeight),
  exactHeight,
)
console.log({
  alignment: 'passed',
  heightPx: exactHeight,
  appendedAtLeadingEdge: true,
})
await page.screenshot({ path: `${out}/exact-height-alignment.png` })
const customPages = JSON.stringify(saved.pages)
await page
  .getByRole('button', { name: 'Вернуть исходный вид', exact: true })
  .click()
await page
  .getByText('Исходные страницы аналитики до конструктора.', { exact: false })
  .waitFor()
await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
await page.getByText('Изменения сохранены', { exact: true }).waitFor()
assert.equal(saved.layoutMode, 'classic')
assert.equal(JSON.stringify(saved.pages), customPages)
await page.goto(`${origin}/#/analytics`)
await page.getByRole('button', { name: 'Анализировать', exact: true }).click()
await page.getByText('Можно продолжать работу.', { exact: false }).waitFor()
assert.equal(await page.locator('.statistics-ai-overlay').count(), 0)
await page.getByRole('button', { name: 'Риски и аварии', exact: true }).click()
assert.equal(
  await page.getByText('Можно продолжать работу.', { exact: false }).count(),
  1,
)
aiJob = { ...aiJob, status: 'completed' }
await page.reload()
await page.getByRole('button', { name: 'Обзор', exact: true }).click()
await page.getByRole('button', { name: 'Анализировать', exact: true }).click()
await page.getByText('Можно продолжать работу.', { exact: false }).waitFor()
assert.equal(
  aiRuns,
  2,
  'Manual analysis must submit a fresh job after completion',
)
assert.deepEqual(errors, [])
console.log({
  restoreOriginalLayout: 'passed',
  preservedCustomPages: true,
  nonblockingAi: 'passed',
  aiRuns,
})
writeFileSync(
  `${out}/result.json`,
  JSON.stringify(
    { geometry, composite, errors, saved, categoryResults },
    null,
    2,
  ),
)
await browser.close()
