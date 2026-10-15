const thresholdCards = {
  devices: [
    createMetricCard('Температура (°C)', 'Перегрев оборудования, графики, аварии и расчет риска', 'температура', '°C', '20', '40', '90', '100'),
    createMetricCard('Напряжение (В)', 'Отклонения напряжения, качество питания и аварийные правила', 'напряжение', 'В', '520', '600', '680', '720'),
    createMetricCard('Ток (А)', 'Перегрузка фидеров, выключателей и трансформаторов', 'ток', 'А', '0', '450', '900', '1100'),
    createMetricCard('Мощность (МВт)', 'Нагрузка устройства, прогноз и сравнение между подстанциями', 'мощность', 'МВт', '0', '1.8', '3.2', '3.8'),
  ],
  substations: [
    createMetricCard('Общая мощность (МВт)', 'Суммарная мощность устройств подстанции', 'общая мощность', 'МВт', '0', '8', '14', '16'),
    createMetricCard('Пиковая загрузка (%)', 'Пиковая загрузка подстанции за смену', 'пиковая загрузка', '%', '0', '60', '85', '95'),
    createMetricCard('Средний ток (А)', 'Среднее значение тока по устройствам подстанции', 'средний ток', 'А', '0', '450', '850', '1050'),
    createMetricCard('Среднее напряжение (В)', 'Среднее значение напряжения по устройствам подстанции', 'среднее напряжение', 'В', '520', '600', '680', '720'),
    createMetricCard('Макс. температура (°C)', 'Максимальная температура среди устройств подстанции', 'максимальная температура', '°C', '20', '45', '90', '100'),
  ],
}

const deviceCatalog = [
  { prefix: 'MV', name: 'МВ 1', type: 'Масляный выключатель' },
  { prefix: 'MV', name: 'МВ 2', type: 'Масляный выключатель' },
  { prefix: 'MV', name: 'МВ 3', type: 'Масляный выключатель' },
  { prefix: 'MVKV', name: 'МВ КВ 1', type: 'Масляный выключатель катодного выпрямителя' },
  { prefix: 'MVKV', name: 'МВ КВ 2', type: 'Масляный выключатель катодного выпрямителя' },
  { prefix: 'MVKV', name: 'МВ КВ 3', type: 'Масляный выключатель катодного выпрямителя' },
  { prefix: 'LV', name: 'ЛВ 1', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 2', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 3', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 4', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 5', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 6', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 7', type: 'Линейный выключатель' },
  { prefix: 'LV', name: 'ЛВ 8', type: 'Линейный выключатель' },
  { prefix: 'ZV', name: 'ЗВ', type: 'Запасной выключатель' },
  { prefix: 'PZSH', name: 'ПЗШ', type: 'Переключатель запасной шины' },
  { prefix: 'A', name: 'А 1', type: 'Трансформатор' },
  { prefix: 'A', name: 'А 2', type: 'Трансформатор' },
  { prefix: 'A', name: 'А 3', type: 'Трансформатор' },
]

const devices = Array.from({ length: 8 }, (_, index) => index + 1).flatMap((substationNumber) => (
  deviceCatalog.map((device) => ({
    id: `tp-${substationNumber}-${device.prefix.toLowerCase()}-${device.name.replace(/\s+/g, '-').toLowerCase()}`,
    inventoryNumber: `TP${String(substationNumber).padStart(2, '0')}-${device.prefix}-${device.name.replace(/\D/g, '') || '0'}`,
    name: device.name,
    substationCode: `ТП №${substationNumber}`,
    substationName: `Тяговая подстанция №${substationNumber}`,
    type: device.type,
  }))
))

const reportValues = new Map()
let activeMode = 'thresholds'
let activeThresholdTab = 'devices'
let activeSubstation = 'ТП №1'

function createMetricCard(title, description, metricName, unit, min, average, max, critical) {
  return {
    description,
    metricName,
    title,
    unit,
    values: { min, average, max, critical },
  }
}

function getTodayInputValue() {
  return new Intl.DateTimeFormat('sv-SE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date())
}

function getReportValue(deviceId, field) {
  const values = reportValues.get(deviceId) ?? {}
  return values[field] ?? ''
}

function setReportValue(deviceId, field, value) {
  const values = reportValues.get(deviceId) ?? {}
  reportValues.set(deviceId, { ...values, [field]: value })
  updateReportSummary()
}

function getNumberValue(value) {
  const number = Number(String(value).replace(',', '.').trim())
  return Number.isFinite(number) ? number : Number.NaN
}

function renderMetricCards() {
  const grid = document.querySelector('#metricsGrid')
  grid.innerHTML = ''

  thresholdCards[activeThresholdTab].forEach((card) => {
    const article = document.createElement('article')
    article.className = 'metric-card'
    article.innerHTML = `
      <header class="metric-card__header">
        <span class="metric-card__icon" aria-hidden="true">▢</span>
        <h2>${card.title}</h2>
      </header>
      <div class="metric-card__description">${card.description}</div>
      <div class="metric-card__body">
        ${renderMetricRow(card, 'min', `Минимальная ${card.metricName}`)}
        ${renderMetricRow(card, 'average', `Средняя ${card.metricName}`)}
        ${renderMetricRow(card, 'max', `Максимальная ${card.metricName}`)}
        ${renderMetricRow(card, 'critical', `Критическая ${card.metricName}`)}
      </div>
    `
    grid.append(article)
  })
}

function renderMetricRow(card, field, label) {
  return `
    <label class="metric-row">
      <span>${label}</span>
      <span class="metric-row__control">
        <input inputmode="decimal" value="${card.values[field]}" />
        <em>${card.unit}</em>
      </span>
    </label>
  `
}

function renderSubstations() {
  const tabs = document.querySelector('#substationTabs')
  const substations = Array.from(new Map(devices.map((device) => [
    device.substationCode,
    { code: device.substationCode, name: device.substationName },
  ])).values())

  tabs.innerHTML = ''
  substations.forEach((substation) => {
    const button = document.createElement('button')
    button.className = substation.code === activeSubstation ? 'is-active' : ''
    button.type = 'button'
    button.innerHTML = `<strong>${substation.code}</strong><span>${substation.name}</span>`
    button.addEventListener('click', () => {
      activeSubstation = substation.code
      renderSubstations()
      renderReportRows()
    })
    tabs.append(button)
  })
}

function renderReportRows() {
  const tbody = document.querySelector('#reportRows')
  tbody.innerHTML = ''

  devices
    .filter((device) => device.substationCode === activeSubstation)
    .forEach((device) => {
      const tr = document.createElement('tr')
      tr.innerHTML = `
        <td>
          <strong>${device.name}</strong>
          <span>${device.inventoryNumber}</span>
        </td>
        <td>${device.type}</td>
        ${renderReportInput(device, 'temperature')}
        ${renderReportInput(device, 'voltage')}
        ${renderReportInput(device, 'current')}
        ${renderReportInput(device, 'power')}
      `
      tr.querySelectorAll('input').forEach((input) => {
        input.addEventListener('input', (event) => {
          setReportValue(device.id, event.target.dataset.field, event.target.value)
        })
      })
      tbody.append(tr)
    })

  updateReportSummary()
}

function renderReportInput(device, field) {
  return `<td><input data-field="${field}" inputmode="decimal" value="${getReportValue(device.id, field)}" /></td>`
}

function updateReportSummary() {
  const fields = ['temperature', 'voltage', 'current', 'power']
  const filledRows = devices.filter((device) => {
    const values = reportValues.get(device.id) ?? {}
    return fields.some((field) => String(values[field] ?? '').trim())
  }).length
  const criticalRows = devices.filter((device) => {
    const values = reportValues.get(device.id) ?? {}
    return getNumberValue(values.temperature) >= 100
      || getNumberValue(values.voltage) >= 720
      || getNumberValue(values.current) >= 1100
      || getNumberValue(values.power) >= 3.8
  }).length

  document.querySelector('#totalRows').textContent = String(devices.length)
  document.querySelector('#filledRows').textContent = String(filledRows)
  document.querySelector('#criticalRows').textContent = String(criticalRows)
}

function setActiveMode(mode) {
  activeMode = mode
  document.querySelectorAll('.mode-tabs__button').forEach((button) => {
    button.classList.toggle('mode-tabs__button--active', button.dataset.mode === activeMode)
  })
  document.querySelectorAll('[data-view]').forEach((view) => {
    view.classList.toggle('is-hidden', view.dataset.view !== activeMode)
  })
}

document.querySelectorAll('.mode-tabs__button').forEach((button) => {
  button.addEventListener('click', () => setActiveMode(button.dataset.mode))
})

document.querySelectorAll('.settings-tabs__button').forEach((button) => {
  button.addEventListener('click', () => {
    activeThresholdTab = button.dataset.thresholdTab
    document.querySelectorAll('.settings-tabs__button').forEach((tabButton) => {
      tabButton.classList.toggle('settings-tabs__button--active', tabButton.dataset.thresholdTab === activeThresholdTab)
    })
    renderMetricCards()
  })
})

document.querySelector('#saveReport').addEventListener('click', () => {
  window.localStorage.setItem('ascm:test:daily-report', JSON.stringify(Object.fromEntries(reportValues)))
})

document.querySelector('#reportDate').value = getTodayInputValue()
renderMetricCards()
renderSubstations()
renderReportRows()
