# AI Agent Notes: ExtBel Analytics

Этот файл нужен следующему ИИ-агенту, который будет продолжать модуль Analytics. Не смешивай Analytics с общими `widgets/` и `pages/`, если изменение относится к статистике, аналитике, AI-анализу, прогнозам, рискам, предупреждениям или виджетам дашборда.

## Быстрая карта

Frontend:

- `client/src/modules/index.ts` - registry модулей платформы.
- `client/src/modules/analytics/index.ts` - публичные экспорты Analytics.
- `client/src/modules/analytics/model/analytics-config.ts` - widget registry, отраслевые пресеты, типы.
- `client/src/modules/analytics/ui/analytics-admin-page.tsx` - конструктор страниц/виджетов.
- `client/src/modules/analytics/ui/analytics-module-page.tsx` - runtime-страница Analytics.
- `client/src/modules/analytics/widgets/statistics-dashboard` - все виджеты и данные аналитики.

Backend:

- `server/src/modules/analytics/index.ts` - главный entrypoint backend-модуля.
- `server/src/modules/analytics/router.ts` - API `/api/analytics/*`.
- `server/src/modules/analytics/config.ts` - настройки модуля и sanitizer.
- `server/src/modules/analytics/ai-statistics.ts` - AI pipeline.
- `server/src/modules/analytics/ai-scheduler.ts` - плановый запуск.
- `server/src/modules/index.ts` - подключение модулей платформы к Express.

Docs/API:

- `docs/analytics/README.md` - human-readable module docs.
- `docs/analytics-module-architecture.md` - общая архитектурная заметка.
- `server/src/openapi.ts` - Swagger/OpenAPI.

## Не нарушай границу модуля

Делай так:

- новые аналитические виджеты добавляй в `client/src/modules/analytics/widgets/statistics-dashboard`;
- новые настройки добавляй в `analytics-config.ts` и серверный `server/src/modules/analytics/config.ts`;
- новые backend endpoints добавляй в `server/src/modules/analytics/router.ts`;
- новые AI-данные добавляй через нормализаторы в `ai-statistics.ts`;
- наружу экспортируй только то, что нужно хосту, через `client/src/modules/analytics/index.ts`.

Не делай так:

- не возвращай аналитику в `client/src/widgets/statistics-dashboard`;
- не добавляй новые Analytics API в общий `server/src/routes.ts`;
- не импортируй внутренние файлы Analytics из других модулей напрямую, если можно использовать public `index.ts`;
- не удаляй legacy `/statistics` и `/api/statistics/ai-analysis/*`, пока клиенты не мигрированы.

## Модели данных

### Client settings

```ts
type AnalyticsIndustry = 'energy' | 'water'

type StatisticsTabId =
  | 'overview'
  | 'load-forecast'
  | 'risks'
  | 'telemetry'
  | 'repairs'
  | 'weather'
  | 'warnings'
  | 'transport'

type AnalyticsWidgetId =
  | 'summary'
  | 'load-forecast'
  | 'substation-load'
  | 'feeder-status'
  | 'risk-matrix'
  | 'incident-history'
  | 'repairs'
  | 'telemetry'
  | 'weather'
  | 'warnings'

type AnalyticsPageConfig = {
  id: string
  title: string
  tabId: StatisticsTabId
  widgetIds: AnalyticsWidgetId[]
}

type AnalyticsModuleSettings = {
  enabled: boolean
  industry: AnalyticsIndustry
  layoutMode?: 'classic' | 'custom'
  visibleTabs: StatisticsTabId[]
  pages: AnalyticsPageConfig[]
  updatedAt?: string
}
```

### Backend tables

```sql
analytics_module_settings(
  id boolean primary key,
  config jsonb,
  updated_at timestamptz
)

daily_reports(
  id uuid primary key,
  report_date date unique,
  completion_status text,
  source text,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz,
  updated_at timestamptz
)

daily_report_rows(
  id uuid primary key,
  report_id uuid references daily_reports(id),
  device_id uuid references devices(id),
  inventory_number text,
  device_name text,
  device_type text,
  device_status text,
  substation_code text,
  substation_name text,
  temperature numeric,
  voltage numeric,
  current_value numeric,
  power numeric,
  metrics jsonb
)

statistics_ai_analyses(
  id uuid primary key,
  period_start date,
  period_end date,
  status text,
  model text,
  trigger_type text,
  request_payload jsonb,
  response_payload jsonb,
  error_message text,
  created_by uuid,
  created_at timestamptz,
  completed_at timestamptz
)

statistics_ai_snapshots(
  id uuid primary key,
  analysis_id uuid references statistics_ai_analyses(id),
  period_start date,
  period_end date,
  summary jsonb,
  warnings jsonb,
  risks jsonb,
  repairs jsonb,
  load_forecast jsonb,
  telemetry jsonb,
  data_quality jsonb,
  raw_payload jsonb,
  created_at timestamptz
)
```

## AI pipeline

`runStatisticsAiAnalysis(triggerType, userId)`:

1. Собирает контекст из daily reports, active warnings, repairs, thresholds and forecast baseline.
2. Компактно упаковывает input для Cloudflare Workers AI.
3. Требует JSON-ответ по схеме `ai-statistics-analysis.v1`.
4. При некорректном или обрезанном ответе пробует следующий формат/провайдера в общем лимите времени. После исчерпания попыток фиксирует ошибку, а не выдумывает ИИ-отчёт.
5. Нормализует результат: фильтрует водоканал/посторонние сущности, оставляет тяговые подстанции `ТП №1..ТП №8`.
6. Upsert/resolve предупреждений в `warnings`.
7. Сохраняет запуск в `statistics_ai_analyses` и snapshot в `statistics_ai_snapshots`.

Важно: бюджет ответа 8192 токенов (`max_completion_tokens`). Ответ ограничен основными отклонениями (до 3 предупреждений и рисков, до 1 ремонта). В контексте все приборы последнего отчёта (`latestDevices`), дневные агрегаты и отклонения истории за 30 дней. JSON требует основных частей диагностики. Модель по умолчанию совпадает с `tender_app`: `@cf/meta/llama-3.1-8b-instruct-fp8-fast`. Две попытки (JSON mode и обычный JSON) используют одну модель и общий `CLOUDFLARE_TIMEOUT_MS`.

С 03.11.2026 запуск идёт через `statistics_ai_jobs`, миграция `0011_statistics_ai_jobs`.
POST возвращает 202 сразу; `/ai-analysis/status` и realtime обновляют UI без overlay.
Одна активная задача, session advisory lock на всё выполнение, до трёх попыток восстановления после рестарта.
Расписание 00/03/06/09/12/15/18/21 Europe/Minsk, пропущенный текущий слот догоняется при запуске сервера, старые слоты не накапливаются.
`ANALYTICS_AI_SCHEDULE_ENABLED=false` отключает расписание, ручной запуск остаётся.
Сохраняемые состояния задания: queued/running/completed/failed. Не сортировать id::text по текстовому alias: order by statistics_ai_jobs.id.
Детали и ограничения: `docs/analytics-background-ai-2026-11-03.md`.

Сброс интерфейса: `layoutMode=classic` включает реальные исходные ветки StatisticsDashboard из `a7e6d82^` без передачи pages. Пользовательские pages сохраняются, изменение страницы в конструкторе снова выбирает custom. Не заменять classic отраслевым пресетом конструктора.

## API contracts

```text
GET  /api/analytics/settings
PUT  /api/analytics/settings
GET  /api/analytics/ai-analysis/status
GET  /api/analytics/ai-analysis/latest
POST /api/analytics/ai-analysis/run
```

Legacy:

```text
GET  /api/statistics/ai-analysis/latest
POST /api/statistics/ai-analysis/run
```

## Как добавить новый виджет

1. Добавь `AnalyticsWidgetId` в client/server config types.
2. Добавь запись в `analyticsWidgets` с `defaultLayout`. Если блок должен быть доступен пользователю, не ставь `availableInConstructor: false`.
3. Добавь UI-компонент внутри `widgets/statistics-dashboard/ui`.
4. Добавь case в `analytics-configured-page.tsx`.
5. Проверь `analytics-constants.ts`: это единый каталог блоков конструктора и группировка палитры.
6. При необходимости добавь backend data/API внутри `server/src/modules/analytics`.
7. Обнови OpenAPI, если появился новый HTTP endpoint или новый `AnalyticsWidgetId`.

Важно: конструктор должен работать с атомарными блоками, а не только с крупными секциями. Если внутри большого блока есть самостоятельная KPI-карточка, график, таблица или список, добавляй отдельный `AnalyticsWidgetId` для этой части, чтобы пользователь мог разместить ее независимо от родительского раздела.

Размеры блоков хранятся в `widgetLayouts`: `width` — span в 12-колоночной сетке, прежний `height` — пресет высоты, `heightPx` — точная высота контента. Не зашивай размеры только в CSS, иначе сохраненная конфигурация и реальный дашборд начнут расходиться.

С 03.11.2026 `height` поддерживает также `'auto'`. Правила размеров вынесены в
`model/builder-layout.ts`. Общие `AnalyticsWidgetGrid` / `AnalyticsWidgetSurface`
из `ui/analytics-widget-grid.tsx` используют редактор, предпросмотр и runtime;
сохраняй эту общую реализацию. `heightPx` хранит точную высоту 80–5000 px и
имеет приоритет над прежним `height`: не округляй растягивание к пресетам.
Сетка использует обычные последовательные строки без masonry/span-квантования.
Не возвращай старые `analytics-admin__*` и
`analytics-configured-widget * { height: 100% }`: эти правила сжимали составные
секции и обрезали таблицы/рекомендации. Стили редактора изолированы в
`ui/analytics-builder.css`; основной UI состоит из режимов Настройки/Конструктор/
Предпросмотр и вкладок панели Страницы/Каталог/Блок. UI-проверка описана в
`docs/analytics-builder-review-2026-11-03.md`.

## Как добавить новый собираемый показатель

Новые данные для аналитики добавляются не отдельной ручной страницей, а через существующую цепочку конфигураций и ежедневных отчетов.

1. На фронте смотри `client/src/pages/configurations/ui/configurations-page.tsx`.
2. Карточки показателей живут в секциях `statistics_device_metric_thresholds` и `statistics_substation_metric_thresholds`.
3. Для устройства новый показатель должен иметь стабильный `id`, `metricName`, `unit` и пороги. Этот `id` становится колонкой ежедневного отчета.
4. При сохранении отчета сервер сохраняет все динамические значения в `daily_report_rows.metrics`. Legacy-поля `temperature`, `voltage`, `current_value`, `power` оставлены для старого кода.
5. `server/src/modules/analytics/ai-statistics.ts` выбирает `drr.metrics` вместе со старыми колонками, поэтому новые показатели попадают в AI input.

Не возвращай отдельную `/analytics/data` страницу и `analytics_data_categories`, если задача про данные устройств/подстанций. Для этого проекта source of truth - конфигурация собираемых показателей и ежедневный отчет.

## Проверки

Минимум после изменений:

```bash
npm --prefix client run build
npm --prefix server run build
```

Если трогал OpenAPI, проверь `GET /api/docs/openapi.json` после запуска сервера.

## Возобновляемые части анализа

`analysis-history.ts` строит трёхдневную детализацию, месячные/недельные сводки и серверные проверки порогов. `analysis-parts.ts` — SQL миграции 0016 и PostgreSQL-кеш успешных частей/решений о делении. В `requestStationAnalyses` можно передать тестовый store; production использует PostgreSQL. Изменяя промпт или смысл нормализации, меняй версию в ключе частей (`equipment-parts.v2`), чтобы старые оценки не переиспользовались. Проверяй полноту всех inventoryNumber и сценарии обрезания/возобновления на mock API; не расходуй бесплатные квоты в тестах.
