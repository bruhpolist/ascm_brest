import fs from 'node:fs'

const env = Object.fromEntries(
  fs
    .readFileSync('.env.example', 'utf8')
    .split(/\n/)
    .filter((line) => line.includes('='))
    .map((line) => {
      const index = line.indexOf('=')
      return [line.slice(0, index), line.slice(index + 1)]
    }),
)

const key = env.TRELLO_API_KEY
const token = env.TRELLO_TOKEN
const boardId = env.TRELLO_BOARD_ID || 'WCEB8EQ7'

if (!key || !token) {
  throw new Error('Missing TRELLO_API_KEY or TRELLO_TOKEN')
}

const cardName = 'Личный кабинет: персонализированные настройки пользователя'
const cardDescription = [
  'Развить личный кабинет до центра персональных настроек пользователя.',
  '',
  'Цель: дать пользователям возможность настроить профиль, уведомления, интерфейс, рабочую смену, ремонты, аварии, карту, журналы, безопасность и избранное под свой рабочий сценарий.',
].join('\n')

const checklists = [
  {
    name: 'Профиль',
    items: [
      'Редактирование ФИО',
      'Загрузка и обновление аватара',
      'Просмотр email',
      'Просмотр роли и должности',
      'Смена пароля',
    ],
  },
  {
    name: 'Уведомления',
    items: [
      'Включение/выключение уведомлений по авариям',
      'Уведомления только о критичных авариях',
      'Уведомления о ремонтах, где пользователь исполнитель',
      'Уведомления о комментариях к ремонтам',
      'Уведомления об изменении статуса ремонта',
      'Тихие часы, например 22:00-08:00',
    ],
  },
  {
    name: 'Рабочая смена',
    items: [
      'Настройка начала и конца смены',
      'Выбор рабочих дней',
      'Приоритет событий моей смены',
      'Фильтр "только мои ремонты"',
      'Фильтр "только мои аварии / принятые мной"',
    ],
  },
  {
    name: 'Интерфейс',
    items: [
      'Стартовая страница после входа',
      'Плотность интерфейса: компактная / обычная',
      'Тема: светлая / темная / системная',
      'Размер таблиц по умолчанию: 10 / 25 / 50 строк',
      'Запоминание последних фильтров в журналах, авариях и ремонтах',
    ],
  },
  {
    name: 'Карта',
    items: [
      'Стартовый масштаб карты',
      'Избранные подстанции',
      'Показывать только проблемные объекты',
      'Подписи устройств всегда / при наведении',
      'Центр карты по умолчанию',
    ],
  },
  {
    name: 'Ремонты',
    items: [
      'Показывать мои ремонты первыми',
      'Автофильтр "В работе"',
      'Скрывать завершенные ремонты старше N дней',
      'Шаблон комментария к ремонту',
      'Уведомление о скором начале ремонта',
    ],
  },
  {
    name: 'Аварии',
    items: [
      'Сортировка по умолчанию: критичность / время / статус',
      'Автообновление списка аварий',
      'Звук для критичных аварий',
      'Подтверждение закрытия аварии всегда / только для критичных',
      'Показывать timeline сразу раскрытым',
    ],
  },
  {
    name: 'Журналы и аудит',
    items: [
      'Сохраненные фильтры аудита',
      'Формат экспорта по умолчанию: CSV / XLS',
      'Период по умолчанию: сегодня / 7 дней / месяц',
      'Показывать технические детали в строках журнала',
    ],
  },
  {
    name: 'Безопасность аккаунта',
    items: [
      'Список активных сессий пользователя',
      'Завершить другие мои сессии',
      'История входов',
      'Смена пароля',
      '2FA после реализации серверной поддержки',
    ],
  },
  {
    name: 'Избранное и быстрые действия',
    items: [
      'Избранные разделы в сайдбаре',
      'Избранные устройства',
      'Избранные подстанции',
      'Быстрое действие "Создать ремонт"',
      'Быстрое действие "Открыть аварии"',
      'Быстрое действие "Экспорт логов"',
    ],
  },
  {
    name: 'MVP-приоритет',
    items: [
      'Стартовая страница после входа',
      'Тема / плотность интерфейса',
      'Уведомления по авариям и ремонтам',
      'Мои ремонты первыми',
      'Избранные подстанции / устройства',
      'Активные сессии и история входов',
      'Сохранение последних фильтров',
    ],
  },
]

const api = async (path, options = {}) => {
  const url = new URL(`https://api.trello.com/1/${path}`)
  url.searchParams.set('key', key)
  url.searchParams.set('token', token)

  const response = await fetch(url, options)
  const text = await response.text()
  const data = text ? JSON.parse(text) : null

  if (!response.ok) {
    throw new Error(`${response.status} ${JSON.stringify(data)}`)
  }

  return data
}

const board = await api(`boards/${boardId}?fields=name&lists=open&list_fields=name&cards=open&card_fields=name,idList,url`)
const backlogList = board.lists.find((list) => list.name === 'Backlog')

if (!backlogList) {
  throw new Error('Expected list Backlog')
}

let card = board.cards.find((boardCard) => boardCard.name === cardName)

if (!card) {
  const body = new URLSearchParams()
  body.set('idList', backlogList.id)
  body.set('name', cardName)
  body.set('desc', cardDescription)
  body.set('pos', 'bottom')
  card = await api('cards', { method: 'POST', body })
  console.log(`created card\t${card.url}`)
} else {
  console.log(`existing card\t${card.url}`)
}

const existingChecklists = await api(`cards/${card.id}/checklists`)
const existingChecklistNames = new Set(existingChecklists.map((checklist) => checklist.name))

for (const checklist of checklists) {
  if (existingChecklistNames.has(checklist.name)) {
    console.log(`skip checklist\t${checklist.name}`)
    continue
  }

  const checklistBody = new URLSearchParams()
  checklistBody.set('name', checklist.name)
  const createdChecklist = await api(`cards/${card.id}/checklists`, {
    method: 'POST',
    body: checklistBody,
  })

  for (const item of checklist.items) {
    const itemBody = new URLSearchParams()
    itemBody.set('name', item)
    await api(`checklists/${createdChecklist.id}/checkItems`, {
      method: 'POST',
      body: itemBody,
    })
  }

  console.log(`created checklist\t${checklist.name}`)
}

console.log(`done\t${card.url}`)
