# Памятка по проекту для следующих сессий

Проверено по текущей рабочей копии 22 октября 2026. Это карта проекта, а не
гарантия неизменности кода или состояния БД. Перед задачей прочитай этот файл,
`git status --short`, затем только файлы нужного модуля. Полный повторный обзор
репозитория обычно не нужен. При существенных изменениях обновляй памятку.
Числа из аудитов всегда относятся к указанному снимку; актуальные счётчики
нужно получать запросами к БД.

## Ветки и конфигурации стенда

- 26.10: в `stand` сайдбар показывает только MQTT (прочие маршруты сохранены).
  Карточки измерений/статусов имеют общую сетку и равные размеры в строке;
  контейнерные запросы переключают 2/3 колонки без пустого последнего ряда.
  Схема без панели анимации/масштаба: по ширине, fullscreen вписывает весь SVG
  1920×1100 без служебной строки. Справка о потоке вынесена под рисунок.
  Мобильный sidebar больше не занимает 100vh. Проверка: `docs/mqtt-ui-review-2026-10-26.md`.

- Работать с MQTT в `stand`. На GitHub `main` очищена от MQTT коммитом f22a18d;
  история не переписывалась, stand — потомок очищенной main. Исходный снимок
  работы: локальная `backup/mqtt-before-stand-20261022` (ba1d6ee).
- MQTT теперь группа сайдбара: `/mqtt-telemetry/devices|schemes|messages|configurations|analytics`.
  Корневой адрес перенаправляет на devices, детализация устройств сохранена.
- MQTT-копия конфигураций: `client/src/pages/mqtt-configurations/`;
  исходная `pages/configurations` остаётся прежней. GET/PUT `/api/mqtt/settings`.
- Миграция 0008: `mqtt_metric_limits` (topic+key, min/max/critical/direction),
  `mqtt_metric_alert_states` (подавление повторных уведомлений). Пороги nullable,
  изначально отключены. ≥/≤ включают равенство, 0 — допустимое значение.
- `limits.ts` — правила/валидация, `settings.ts` — инвентаризация и сохранение,
  `alerts.ts` — проверки после обычных публикаций и system-уведомления в центре
  событий. Retained не создаёт серверное уведомление, повторная критическая
  публикация не дублирует его до восстановления. Подсветка на карточках по
  последним известным значениям, а не доказанной свежести физического замера.
- `docs/mqtt-stand-configurations.md` — ветки, URL, диапазоны графиков и ограничения.
- Аналитика MQTT: `server/src/modules/mqtt/analytics`, `client/src/modules/mqtt-analytics`.
  GET `/api/mqtt/analytics`, POST `/api/mqtt/analytics/ai`; только обычные публикации,
  внутренняя проверка пригодности рядов и отдельный MQTT-промпт.
  Миграция 0009 — `mqtt_ai_analyses`. API ИИ требует allowExternalProcessing=true;
  UI показывает назначение передачи сводки и запрашивает согласие.
  Вкладки Обзор/ИИ-диагностика/Метеоданные, общий CustomSelect во всех MQTT-фильтрах.
  Показатель выбирается по key, дублирующийся источник отдельно по topic.
  GET `/api/mqtt/analytics/weather` — Open-Meteo по геолокации браузера,
  округление координат, кеш 10 минут; без demo/fallback и записи в БД.
  Общий WeatherCurrentCard переиспользован (исправлен знак минусовой температуры).
  AI: schema → json_object → text, проверка формата/обрезки, bounded retry;
  границы графиков исключены из ИИ-контекста, критические пороги сохранены.
- 22.10 пользователь прямо запросил плановый асинхронный MQTT-ИИ-анализ:
  00/03/06/09/12/15/18/21 Europe/Minsk. Автоматическая передача агрегированной
  сводки настроенному провайдеру в рамках этого расписания разрешена запросом.
  Raw payload, секреты и координаты в ИИ-контекст не включать.
  Живые проверки агента выполнены только на искусственных данных.
- Миграция 0010 применена: mqtt_ai_jobs (durable queue) + mqtt_ai_schedule.
  jobs.ts — worker, lock PostgreSQL, дедупликация слотов, восстановление после
  рестарта. POST /mqtt/analytics/ai теперь 202 (задание, не готовый отчёт),
  GET /ai/status, PUT /ai/schedule (Конфигурации/edit), WS mqtt:ai-changed.
  Расписание включено по умолчанию, глобально за сутки, горизонт 60 минут.
  Фоновая погода требует явного сохранения точки в UI, иначе только MQTT.
- AI report v2: ai-contract.ts + ai-prompt.ts; все metricId, findings с фактами,
  гипотезами/действиями/критерием проверки, forecasts и weatherImpact.
  Лимиты числа выводов/рекомендаций сняты, остаются технические пределы модели.
  Прогноз ИИ — отдельная зелёная линия, привязана к снимку и сравнивается с
  поступающими измерениями до истечения горизонта; не подменять им факты.
  Вёрстка погодного влияния использует классы исходного Analytics, без его
  выдуманной нагрузки. Погода и coLocated идут в контекст без координат.
  Live synthetic v2 прошёл: реально ответил nvidia/nemotron-3.5-super-vl:free.
  Для бесплатной основной модели без явных fallback добавлен openrouter/free.
- Исправление повторных запусков 22.10: при `select id::text` сортировать
  `order by mqtt_ai_jobs.id` / `mqtt_ai_analyses.id`, иначе PostgreSQL сортирует
  текстовый alias (9 новее 17). Ручной POST возвращает новый job, UI сразу
  запоминает его ID; worker вызывает runMqttAi(..., true), обходя кеш отчёта.
- `ai-normalize.ts` изолирует ошибочные/отсутствующие числовые прогнозы и
  погодные части. Погода повторно запрашивается с weather_coverage. Неполное
  покрытие после retry дополняется только фактическими проверками origin=rules
  с явными подписями, validationNotes объясняет пропущенные части; числовые
  точки никогда не синтезировать. Повреждённый JSON/основной разбор не сохранять.
- Редизайн MQTT: AiPanel постоянно смонтирован для управления фоновым запуском,
  отчёт виден только во вкладке ИИ; запуск/расписание в Modal, карточки details.
  Переход из ForecastChart на ИИ — callback переключения вкладки, не hash-link.
  Установлены локальные better-layout/ui/typography/writing из jakubkrehel/skills.
  Проверки редизайна: docs/mqtt-analytics-redesign-review.md.
- Уточнение 22.10: на графике только факт и прогноз ИИ, линейная линия и её
  диапазон удалены. runMqttAi получает дополнительный getMqttAnalysis(day) с тем
  же snapshotAt при hour/week; forecastHistory содержит все суточные бакеты,
  не последние 36. Нормализатор/валидатор прогнозов используют суточный ряд,
  а диагностика — выбранный период. forecastWindow добавляется сервером;
  старый прогноз без этого признака требует повторного анализа. Внутренняя
  статистическая модель остаётся для контроля пригодности рядов, не рисуется.
- AiSummary общий для обзора/диагностики, без clamp и ограничения ширины по
  прямому запросу пользователя. Новые summarySections — тематические пункты
  title/text; старый summary делится Intl.Segmenter без переписывания выводов.
  AiReportView компонует четыре самостоятельные панели: сводка диагностики,
  AiWarnings, AiFollowup, AiReportDetails. MetricLinks вынесен отдельно.
- `targetUrl` MQTT-уведомления формируется из сохранённого payload.mqttTopic в
  REST и WS, включая старые записи. Критические состояния — красноватый фон,
  без красного outline; схема показывает порог рядом с текущим значением.
- `docs/mqtt-analytics.md` — источники, расчёты, ограничения и проверки.

## Продукт и стек

- Репозиторий `ascm_product`, package name `ascm-brest`: ASCM Brest / ExtBel
  Scada и подключаемый ExtBel Analytics внутри ExtBel IoT Platform.
- Мониторинг электросетевой инфраструктуры: аварии, ремонты, заявки, устройства,
  подстанции, карта, схемы, пользователи/роли, журналы, аналитика, MQTT стенда.
- Клиент: React 19, TypeScript, Vite 8, React Router 7, Chart.js 4,
  react-chartjs-2, Leaflet, lucide-react, Tailwind/Vite.
- Сервер: Node.js, TypeScript, Express 5, `pg`, `ws`, `mqtt`, `dotenv`.
  ESM: серверные TS-импорты обычно используют расширение `.js`.
- PostgreSQL 17 + pgcrypto. Docker Compose поднимает только PostgreSQL и Redis 8;
  Node и Vite обычно запускаются на хосте. Прямого использования Redis сервером
  сейчас нет. Корневого npm workspace нет: зависимости клиента/сервера отдельные.

## Навигация по коду

| Область | Куда идти |
| --- | --- |
| Запуск Express, lifecycle, health | `server/src/index.ts` |
| Конфигурация / pg Pool | `server/src/config.ts`, `server/src/db.ts` |
| Схема и seed | `server/src/schema.ts` |
| Фактически запускаемые миграции | `server/src/migrations.ts` |
| API | `server/src/routes.ts`, большой `server/src/routes/legacy-router.ts` |
| Auth, сессии, permissions | `server/src/auth.ts` |
| Swagger/OpenAPI | `server/src/openapi.ts` |
| WebSocket | `server/src/realtime.ts`, клиент `client/src/shared/api/http.ts` |
| Подключение модулей и workers | `server/src/modules/index.ts` |
| MQTT backend | `server/src/modules/mqtt/` |
| Analytics backend | `server/src/modules/analytics/` |
| Роутинг / основной layout | `client/src/app/router/app-router.tsx`, `client/src/app/layouts/app-layout.tsx` |
| HTTP-клиент | `client/src/shared/api/http.ts` |
| MQTT UI | `client/src/pages/mqtt-telemetry/` |
| Analytics UI | `client/src/modules/analytics/` |
| Остальные экраны | `client/src/pages`, `widgets`, `features`, `entities`, `shared` |

Клиент использует структуру, близкую к Feature-Sliced. Analytics держать внутри
своего модуля; перед его изменениями прочитать
`client/src/modules/analytics/AI_AGENT.md` и `readme.md`.

`server/migrations/001_init_schema.sql` существует, но runtime-источник миграций —
TS-массив в `server/src/migrations.ts`. Bootstrap проверяет БД, выполняет миграции,
запускает workers, затем HTTP listen. Не запускай API только ради чтения БД:
его запуск может применить миграции и включить MQTT/AI workers.

## Railway deployment

- `Dockerfile` в корне: Node 22 multi-stage, client/dist и server/dist в одном
  runtime. `.dockerignore`/`.railwayignore` исключают env, локальные копии и ключи.
- Причина failed Railway build 23.10 установлена новым логом: TS2307 для
  client/src/pages/reserves/ui/reserves-page.tsx. Широкое **/reserves в обоих
  ignore-файлах удаляло страницу из upload/Docker context. Исправлено на
  /reserves/ и /server/reserves/; никогда не исключать каталоги бизнес-страниц
  по одному имени. Регрессия в test/deploy-railway.test.mjs проверяет включение
  страницы и исключение runtime-копий через реальный Git ignore matcher.
  client/build.mjs печатает версии, отдельные фазы и вывод компилятора;
  Docker client/server сборки разделены. test/client-build.test.mjs проверяет
  сохранение stderr-диагностики и exit=2 без запуска Vite.
- `railway.json`: /health/db, одна реплика, без сна, restart-on-failure.
  `npm run deploy:railway` вызывает scripts/deploy-railway.mjs с CLI 5.71.0:
  project/Postgres/web/volume /data/domain/variables/up. Это реальное облачное
  действие; --dry-run не обращается к Railway. В задаче подготовки не выполнялось.
- Скрипт переносит только allowlist интеграций, нормализует server/.env.local
  API_KEY в OPENROUTER_API_KEY; значения через stdin, не логировать. Креды первого
  администратора в игнорируемом .railway/credentials-<project-id>.json (0600).
- Config учитывает PORT раньше API_PORT, Railway domain как origin, secure
  cookies в production. SERVE_CLIENT=true включает static-client.ts с SPA fallback.
  HTTP-клиент разворачивает /api в текущий origin для корректного WSS.
- Production: SEED_DEMO_DATA=false, миграция seed создаёт только роли;
  bootstrap-admin.ts создаёт первый аккаунт и не меняет существующие пароли.
  Локальные demo seeds сохранены. Миграции теперь на одном pg client с lock.
- RESERVES_DIR=/data/reserves для файловых резервов, DB — отдельный Postgres.
  Локальная БД автоматически не переносится. Redis реально не используется.
- `DEPLOY_TEST_DB=true npm run test:deployment`: изолированная созданная/удалённая
  тестовая БД + compiled production startup/login/WS/static; требует local PG.
  Документация: docs/railway-deployment.md. Docker daemon отсутствовал, живой
  Railway deploy и Docker image build не проверены.

## Запуск и проверки

```sh
npm --prefix server install
npm --prefix client install
npm run db:up
npm run server:dev
npm run client:dev

npm --prefix server run build
npm --prefix server run test:mqtt
npm --prefix client run build
npm --prefix client run lint
```

- По умолчанию: UI `localhost:5173`, API `localhost:4000`, PostgreSQL
  `localhost:5432`, Redis `localhost:6379`.
- HTTP: `/health`, `/health/db`, `/api/docs`, `/api/docs/openapi.json`.
  WebSocket: `/ws`.
- `npm --prefix server run test:integration` требует запущенный API и выполняет
  действия с данными. Перед запуском смотреть `server/test/integration/api.test.mjs`.
- Обычные MQTT-тесты: `server/test/mqtt/*.test.mjs`; DB-сценарии включаются
  `MQTT_TEST_DB=true` и используют временные таблицы (смотреть сами тесты).
- `mqtt:capture` подключается к реальному брокеру и пишет JSON-пример; это
  диагностика подключения, а не unit-тест и не запись в БД.
- При изменении API согласовать OpenAPI и клиентские типы.

## Конфигурация и доступы

`server/src/config.ts` вызывает dotenv для `../.env`, `../.env.local`,
`.env.local`, `./server/.env.local`, затем стандартного `.env`;
`DOTENV_CONFIG_PATH` заменяет явно указанные пути. Уже заданные переменные
не перезаписываются. CWD влияет на относительные пути: для диагностики удобно
запускаться из `server/`. Локальные настройки есть в `server/.env.local`,
клиентские — в `client/.env.local`; шаблон — `.env.example`.
Не переносить секреты из env в документацию, клиент или вывод команд.

- `DATABASE_URL`, `API_PORT`, `CLIENT_ORIGIN`, `AUTH_*` — серверная конфигурация.
- `VITE_API_URL` — клиент; fallback `http://localhost:4000/api`.
- HTTP-клиент отправляет `credentials: include`; auth — сессии PostgreSQL
  `user_sessions` и httpOnly cookie. Главные проверки доступа на сервере.
- AI-конфигурация `OPENROUTER_*` — серверная; scheduler проверяет время раз в
  минуту и запускает анализ в 20:00 Europe/Minsk при отсутствии готового анализа.

## Данные и ограничения

- Основные группы таблиц: пользователи/роли/сессии/безопасность; активы
  `substations/devices/geo_data`; аварии `alarms/alarm_timeline`; эксплуатация
  `repairs/repair_comments/service_requests/warnings`; уведомления и настройки
  пользователей; конфигурации; `daily_reports/daily_report_rows`;
  `statistics_ai_analyses/statistics_ai_snapshots`; `logs`; MQTT; `schema_migrations`.
- `statistics_ai_*` — результаты аналитики, не архив MQTT-показателей.
- Многие API ещё находятся в legacy-router. Справочники устройств/подстанций/
  геоданных имеют read-only API; наличие UI не гарантирует серверный CRUD.
- Поля 2FA существуют, полноценный TOTP login flow пока не реализован.
- Встроенные JSON-резервы: `docs/reserves.md`, реализация в legacy-router.
  Пути зависят от CWD (`reserves/`). MQTT-таблицы сейчас отсутствуют в списке
  резервируемых таблиц, включая preset `full`.

## MQTT: актуальная модель

- С 16.10.2026 текущий фильтр — отдельный сегмент `lora` с точным регистром:
  `(^|/)lora(/|$)`. 22.10 миграция 0007 удалила старые decoded и пустые payload.
  `shouldStoreMqttMessage` дополнительно запрещает сегмент decoded даже внутри lora.
- Конфигурация `server/src/modules/mqtt/config.ts`: `MQTT_*` с fallback на
  `STAND_IP/PORT/PROTOCOL/NAME/PASS`. Без хоста или при `MQTT_ENABLED=false`
  worker выключен. Подписка по умолчанию `#`, QoS 1, reconnect 5 секунд,
  clean session; сервер получает push-сообщения, не опрашивает брокер.
- `service.ts` → `message.ts` → `lora.ts` → `repository.ts`: последовательная
  обработка; лимит payload 1 MiB по умолчанию; receivedAt — время приёма сервером.
- `mqtt_messages`: каждое принятое непустое сообщение, включая повторное и
  retained; исходные topic/raw payload/encoding/parsed JSON/QoS/retained/time,
  нормализованные `device_topic` и `telemetry_payload`.
- `mqtt_device_states`: одна строка на ключ устройства; объединённый payload,
  времена отдельных полей `field_times`, последний message ID и receivedAt.
  История и upsert состояния атомарны одним SQL-запросом. Отсутствующие поля и
  JSON null не стирают предыдущие значения; это последнее известное состояние,
  не гарантированно свежее измерение всех полей.
- Скаляр `lora/<metric>/<EUI>` с JSON-числом объединяется в `lora/<EUI>`.
  Пустой/пробельный payload отбрасывается worker и repository до записи;
  CHECK-ограничения БД также запрещают пустые payload и decoded. Нули сохраняются.
  Эта проверка касается исходного текста: непустые JSON `{}`/`null` отдельно
  не фильтруются. EM300-TH в конверте
  `/lora` декодируется из base64 только для поддержанного профиля.
- Метрики не хранятся отдельной таблицей по одной строке на показатель.
  `/api/mqtt/history` разворачивает числовые JSON-поля и считает avg/min/max/count
  на лету. 15m/hour/6h/day/week/month → buckets 5s/10s/60s/300s/1800s/7200s;
  custom 1 секунда–366 дней. Источник времени — received_at, включая retained.
- `/api/mqtt/status|devices|messages|history` требуют авторизации.
  История сообщений: cursor ID, default 50, max 200, поиск и фильтры дат/топика.
- MQTT UI использует общий WebSocket `/ws`: `mqtt:changed` после записи,
  `mqtt:status` при изменении подключения, `realtime:ready` для синхронизации.
  REST — начальная загрузка и перечитывание по событию; регулярного 5s-опроса нет.
  Фиксированные архивные диапазоны/страницы не обновляются автоматически.
  Близкие изменения объединяются за 100 мс на сервере и клиенте; ошибка REST
  вызывает повтор активного запроса через 5–30 с. Фокус/ready восстанавливают данные.
- Общий клиентский транспорт в `shared/api/realtime-client.ts`, используется через
  `connectRealtime` из `http.ts`; один сокет на вкладку для всех подписчиков.
  AuthProvider перезапускает транспорт при смене user ID. WS проверяет Origin,
  сессию/idle/blocked/IP whitelist; heartbeat и перепроверка сессии раз в 30 с,
  защита медленных клиентов по bufferedAmount. Без сессии закрывается кодом 4001.
- Карточки скрывают источники без отображаемых полей и явно исключённый
  `lora/24e124136056a19a`; сообщения исключённого источника остаются в журнале.
- Подтверждённые единицы: pressure LoRa приходит в кПа и отображается в UI в барах
  (хранение и пороги остаются в исходных кПа), water — накопленный объём м³;
  distance для `24e124626f457204` — мм. Не назначать единицы прочим источникам
  по догадке. `socket_status` показывает питание, не подтверждает циркуляцию.
- Вкладка схем MQTT: привязки в localStorage `ascm.mqtt.hydraulic.bindings.v1`,
  не таблица PostgreSQL.
- Автоматической очистки/TTL/дедупликации MQTT-архива и дисковой очереди повторной
  записи при ошибке БД нет. При выключенном backend непрерывность архива не
  гарантируется; retained при переподключении может повторять старое значение.
- Первый LoRa-пакет запуска сохраняется в `/tmp/ascm-mqtt-sample.json`;
  `MQTT_LOG_MESSAGES` по умолчанию true. Логи и sample — не отдельная БД истории.
- Миграции MQTT: 0003 журнал, 0004 индексы, 0005 состояния, 0006 LoRa-нормализация.
  0007 — удаление decoded/пустых payload, пересборка состояний по оставшемуся
  журналу и CHECK-ограничения. После очистки три источника только с пустыми
  payload исчезли из состояний; заполненный скрытый EM300-TH остаётся в архиве.

## Документация и предыдущая проверка

- `README.md` — общий обзор; `FUNCTIONAL_CHECKLIST.md` — состояние функций.
- `docs_stands.md` — подробная актуальная MQTT/LoRa-документация.
- `docs/mqtt-integration.md` — сверху актуальный режим, ниже историческое описание
  decoded; не принимать старые разделы за текущий алгоритм.
- `docs/mqtt-storage-audit-2026-10-22.md` — аудит БД с точным временем, объёмом,
  периодичностью, пустыми сообщениями и SQL для повторной проверки.
- `docs/mqtt-delivery-and-cleanup-2026-10-22.md` — последующая очистка и разбор
  push-доставки, retained и частоты реальных публикаций. Счётчики первого аудита
  относятся к состоянию до очистки.
- На момент обзора в рабочем дереве уже было много пользовательских изменений
  MQTT, миграций, документации и тестов, а также новые LoRa/scheme файлы.
  Не откатывать их и не считать автоматически своими изменениями.

- `docs/mqtt-realtime-and-alarm-fields.md` — WebSocket-реализация и реальные поля
  для будущего аварийного мониторинга. 22.10 около 12:10 Минск розетка возобновила
  обычные публикации примерно раз в минуту; ранние выводы об отсутствии её потока
  были верны только для снимка 11:29. Проверять live/retained отдельно.
