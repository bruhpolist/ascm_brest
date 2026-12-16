# ExtBel Analytics

Актуальные подробности: [конструктор](../analytics-builder-review-2026-11-03.md),
[исходное отображение и фоновый ИИ](../analytics-background-ai-2026-11-03.md),
[памятка разработчику](AI_AGENT.md). Пути к коду ниже указаны от корня репозитория.

ExtBel Analytics - модуль аналитики внутри ExtBel IoT Platform. В текущем проекте он интегрирован с ExtBel Scada, но устроен как отдельный подключаемый модуль: клиентская часть живет в `client/src/modules/analytics`, серверная часть - в `server/src/modules/analytics`.

## Назначение

Модуль отвечает за:

- аналитический дашборд `/analytics`;
- настройки отраслевой сборки `/analytics/settings`;
- выбор видимых аналитических табов;
- конструктор страниц из аналитических блоков;
- прогноз нагрузки, риски, предупреждения, ремонты, телеметрию, метеоданные;
- ИИ-анализ ежедневных отчетов и формирование предупреждений/рекомендаций.

Legacy-страница `/statistics` оставлена как совместимость и импортирует `StatisticsDashboard` из модуля Analytics.

## Frontend

Главные точки входа:

- `client/src/modules/index.ts` - registry модулей платформы. Хост берет отсюда маршруты и пункты меню.
- `client/src/modules/analytics/index.ts` - публичный API модуля Analytics.
- `client/src/modules/analytics/ui/analytics-module-page.tsx` - страница `/analytics`.
- `client/src/modules/analytics/ui/analytics-admin-page.tsx` - админ-настройки `/analytics/settings`.
- `client/src/modules/analytics/model/analytics-config.ts` - типы, пресеты отраслей, список виджетов.
- `client/src/modules/analytics/model/analytics-constants.ts` - единый каталог блоков, доступных в конструкторе, и группировка палитры по разделам.
- `client/src/modules/analytics/api/analytics-settings.ts` - API сохранения/загрузки конфигурации.
- `client/src/modules/analytics/widgets/statistics-dashboard` - все аналитические виджеты, модели и API старого раздела статистики.

Конфигурация страницы строится из `AnalyticsModuleSettings`:

```ts
type AnalyticsModuleSettings = {
  enabled: boolean
  industry: 'energy' | 'water'
  layoutMode?: 'classic' | 'custom'
  visibleTabs: StatisticsTabId[]
  pages: Array<{
    id: string
    title: string
    tabId: StatisticsTabId
    widgetIds: AnalyticsWidgetId[]
    widgetLayouts?: Partial<Record<AnalyticsWidgetId, {
      width?: 3 | 4 | 6 | 8 | 12
      height?: 2 | 3 | 4 | 5 | 6 | 8 | 'auto'
      heightPx?: number
    }>>
  }>
  updatedAt?: string
}
```

Дашборд получает `visibleTabs` и `pages`, затем `analytics-configured-page.tsx` рендерит блоки по `widgetIds`. `widgetLayouts` хранит ширину и высоту блока в 12-колоночной auto-layout сетке. Новые блоки добавляются через `analyticsWidgets`, выводятся в конструктор через `analytics-constants.ts` и маппятся в `AnalyticsConfiguredPage`.

### Исходное отображение

«Вернуть исходный вид» включает `layoutMode=classic` с оригинальными разделами
StatisticsDashboard. Пользовательские страницы сохраняются; изменение сборки
возвращает `custom`. Сброс требуется сохранить, его можно отменить до сохранения.

### Редактор страниц

Настройки разделены на три режима: «Настройки», «Конструктор» и «Предпросмотр».
В конструкторе одна выбранная страница, ограниченная высотой окна панель
«Страницы / Каталог / Блок» и независимо прокручиваемый холст. Каталог имеет
поиск и категории; добавленные блоки помечены. Поддержаны копирование страниц,
перестановка блоков перетаскиванием или кнопками, отмена/повтор последних 40
изменений и явное сохранение. Загрузка с ошибкой не разрешает редактировать
пресет поверх неизвестной серверной конфигурации.

`ui/analytics-widget-grid.tsx` используется редактором, предпросмотром и
опубликованной страницей. Обычные строки CSS Grid следуют порядку блоков;
новая строка начинается слева, без обратного заполнения свободных мест.
У составных секций нет `height: 100%` на каждом потомке.
Графики получают оставшуюся высоту через flex; большие списки при заданной
высоте прокручиваются. Режим `height: 'auto'` раскрывает всё содержимое.
Числовые размеры остаются совместимыми с прежними настройками: высота контента
равна `height * 88 + (height - 1) * 16` px. Новые растягивания сохраняют точный
`heightPx` (80–5000 px), имеющий приоритет над прежним `height`, без округления
к набору пресетов. Размеры меняются за край либо через подписанные поля;
Escape отменяет текущее растягивание. Новые форматы `auto` и `heightPx`
сохраняется в прежнем JSONB, миграция БД не требуется.

Основные файлы: `model/builder-layout.ts`, `ui/analytics-admin-page.tsx`,
`ui/analytics-widget-grid.tsx`, `ui/analytics-builder.css`. Проверка контракта
и операций: `cd server && node --import tsx --test test/analytics-builder.test.mjs`.

Браузерный регрессионный сценарий — `client/test/analytics-builder.browser.mjs`.
При запущенном `vite preview --host 127.0.0.1 --port 4178` и доступном Playwright:

```sh
node --import ./server/node_modules/tsx/dist/loader.mjs client/test/analytics-builder.browser.mjs
```

`PLAYWRIGHT_MODULE` позволяет указать путь к установленному `playwright-core`,
`BROWSER_EXECUTABLE` — путь к Chromium, `TEST_ORIGIN` — адрес preview,
`REVIEW_OUTPUT` — папку снимков. Сценарий перехватывает API и WebSocket,
работает на тестовых данных и не записывает настройки в рабочую БД.

## Backend

Серверная часть отделена в `server/src/modules/analytics` как microservice-ready модуль:

- `index.ts` - главный backend entrypoint модуля: manifest, регистрация роутов и запуск воркеров.
- `router.ts` - HTTP API `/api/analytics/*` и legacy alias `/api/statistics/*`.
- `config.ts` - серверные типы настроек и нормализация входной конфигурации.
- `ai-statistics.ts` - сбор отчётных данных, вызов Cloudflare Workers AI, проверка ответа и сохранение snapshot. Ошибка провайдера больше не подменяется локальным ИИ-отчётом.
- `ai-jobs.ts` - очередь PostgreSQL, блокировка между воркерами, восстановление прерванных заданий.
- `ai-scheduler.ts` - фоновый запуск каждые 3 часа: 00/03/06/09/12/15/18/21 Europe/Minsk.

Хост подключает модуль через `server/src/modules/index.ts`:

```ts
registerAnalyticsService(app)
startAnalyticsServiceWorkers()
```

Это пока один Node.js процесс вместе с основным API, но граница сервиса уже выделена: у модуля есть собственный entrypoint, роуты, воркеры, таблицы и realtime-события. Для выноса в отдельный микросервис нужно заменить прямые импорты `db/auth/realtime` адаптерами или сетевыми контрактами.

## API

Основные endpoints:

- `GET /api/analytics/settings` - получить сохраненную конфигурацию модуля.
- `PUT /api/analytics/settings` - сохранить конфигурацию, требуется администратор.
- `GET /api/analytics/ai-analysis/latest` - получить последний AI snapshot.
- `POST /api/analytics/ai-analysis/run` - поставить ручное задание, ответ 202 `{job}`, требуется администратор. Пока задание активно, возвращает его; после завершения создаёт новое.
- `GET /api/analytics/ai-analysis/status` - последнее задание, доступность настройки провайдера и расписание.

Legacy endpoints:

- `GET /api/statistics/ai-analysis/latest`
- `POST /api/statistics/ai-analysis/run`

Legacy endpoints нужны только для плавной миграции старых клиентов.

## Данные

Analytics использует:

- `analytics_module_settings` - JSONB-настройки страниц, табов, отрасли и виджетов;
- `configuration_data_sections` - конфигурации интеграции, включая набор собираемых показателей устройств и подстанций;
- `daily_reports` и `daily_report_rows` - ежедневные отчеты с телеметрией устройств. Базовые поля `temperature`, `voltage`, `current_value`, `power` сохранены для совместимости, а новые пользовательские показатели пишутся в `daily_report_rows.metrics`;
- `statistics_ai_analyses` - журнал запусков AI-анализа;
- `statistics_ai_snapshots` - нормализованный результат AI-анализа;
- `warnings` - предупреждения, которые AI может создать или закрыть;
- `repairs` и `repair_comments` - ремонтные работы и комментарии;
- `devices`, `substations`, `geo_data` - справочники оборудования и локаций;
- `configuration_data_sections` - пороги и конфигурации для AI-контекста.

## Расширяемые показатели отчетов

Новые данные для аналитики добавляются через страницу конфигураций проекта, а не через отдельную ручную страницу Analytics. В секциях `statistics_device_metric_thresholds` и `statistics_substation_metric_thresholds` карточки показателей описывают:

- `id` - стабильный ключ показателя, он же колонка в ежедневном отчете и ключ в `daily_report_rows.metrics`;
- `title` - название карточки в конфигурации;
- `metricName` - подпись колонки в ежедневном отчете;
- `unit` - единица измерения;
- пороги `min`, `average`, `max`, `critical`.

После добавления карточки в конфигурации она автоматически появляется в таблице ежедневного отчета. При сохранении отчета сервер сохраняет значение в JSONB `daily_report_rows.metrics`, а для старых показателей дополнительно поддерживает legacy-колонки и alias (`temperature`, `voltage`, `current`, `power`). AI-анализ получает и thresholds, и `metrics`, поэтому новые поля становятся частью входного контекста.

## Realtime

Модуль отправляет события:

- `analytics-settings:changed` - изменены настройки страниц/виджетов.
- `statistics-ai-analysis:changed` - создан или обновлен AI snapshot.
- `warnings:changed` - AI или пользователь изменил предупреждения.

## Переменные окружения AI

- `CLOUDFLARE_ACCOUNT_ID` — ID аккаунта Cloudflare; поддерживается алиас `CLOUDFLARE_APP_ID`.
- `CLOUDFLARE_API_TOKEN` — токен с доступом к Workers AI.
- `CLOUDFLARE_MODEL` — модель; по умолчанию `@cf/meta/llama-3.1-8b-instruct-fp8-fast`, как в `tender_app`.
- `CLOUDFLARE_TIMEOUT_MS` — общий бюджет попыток (по умолчанию 600000 мс).

В локальной разработке сервер также читает ID и токен из `client/.env.local`, без префикса `VITE_`. Серверные переменные имеют приоритет. Запросы к Cloudflare выполняются только сервером. В production задайте переменные в окружении сервера.

Таймаут Cloudflare по умолчанию — 10 минут на бюджет запроса группы, без прежнего ограничения 90 секунд на попытку. Транспорт не прерывает ожидание через стандартные 5 минут Node.js. Если Cloudflare сам вернёт ошибку таймаута раньше, приложение сохранит ошибку; увеличение клиентского ожидания не продлевает лимиты провайдера.

### Бесплатный резерв OpenRouter

При отказе Cloudflare анализ переключается на OpenRouter; оставшиеся группы текущего запуска используют резерв. HTTP-ошибки квоты, авторизации и недоступности Cloudflare не вызывают повторную попытку другого JSON-формата. Частичный или некорректный ответ проходит прежнюю проверку полноты и не становится успешным анализом. При отказе обоих сервисов сохраняются ошибка задания и предыдущий успешный отчёт.

- `OPENROUTER_API_KEY` — ключ резерва; для существующей локальной конфигурации поддерживается `API_KEY`, в том числе из `client/.env.local`. Секреты читаются только сервером.
- `OPENROUTER_MODEL` — `openrouter/free` по умолчанию; разрешены также конкретные модели с суффиксом `:free`. Платные модели отклоняются, цена провайдера ограничивается нулём.
- `OPENROUTER_TIMEOUT_MS` — общий бюджет попыток резерва, 180000 мс. Cloudflare сохраняет свой бюджет 600000 мс.

OpenRouter получает те же исходные данные и схему анализа. Если Cloudflare не настроен, используется OpenRouter. Поле `model` сохранённого анализа и `responsePayload.modelsUsed` содержат фактически использованные сервисы/модели. Бесплатные модели OpenRouter также имеют лимиты доступности и запросов. Скрипт Railway переносит ключ как `OPENROUTER_API_KEY`, без раскрытия значения.
