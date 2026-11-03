# Обзор возможностей ASCM Brest

ASCM Brest - веб-приложение для мониторинга и администрирования электросетевой инфраструктуры: аварии, системные события, пользователи, роли, безопасность, карта подстанций, устройства, статистика, ремонты и данные для интеграций.

Продуктовая рамка: текущий репозиторий содержит ExtBel Scada и подключаемый модуль ExtBel Analytics внутри ExtBel IoT Platform.

Актуализировано 03.11.2026 для `main`. Команды и пути к коду — от корня репозитория.
Основные руководства собраны в [каталоге документации](../README.md).

## Стек

- Frontend: React 19, TypeScript, Vite, React Router, Chart.js, Leaflet, lucide-react.
- Backend: Node.js, Express 5, TypeScript, PostgreSQL, pgcrypto, WebSocket (`ws`).
- Infrastructure: Docker Compose для PostgreSQL и Redis. Redis сейчас поднимается инфраструктурно, но серверный код напрямую его не использует.
- Auth: серверные сессии в PostgreSQL + httpOnly cookie.

## Быстрый старт

1. Установить зависимости:

```bash
npm install
npm --prefix client install
npm --prefix server install
```

2. Поднять инфраструктуру:

```bash
npm run db:up
```

3. Запустить весь проект:

```bash
npm run dev
```

По умолчанию:

- клиент: `http://localhost:5173`
- API: `http://localhost:4000`
- Swagger UI: `http://localhost:4000/api/docs`
- OpenAPI JSON: `http://localhost:4000/api/docs/openapi.json`
- WebSocket: `ws://localhost:4000/ws`
- PostgreSQL: `postgres://ascm:ascm_password@localhost:5432/ascm_brest`

Тестовые seeded-пользователи создаются в `server/src/schema.ts`. Пароль для seeded-аккаунтов: `dispatcher`.

## Конфигурация

Сервер читает `.env` из корня проекта и из текущей директории запуска. Основные переменные:

- `API_PORT` - порт API, по умолчанию `4000`.
- `CLIENT_ORIGIN` - разрешенный origin клиента, по умолчанию `http://localhost:5173`.
- `DATABASE_URL` - строка подключения PostgreSQL.
- `REDIS_URL` - строка Redis, зарезервирована под будущую инфраструктуру.
- `AUTH_COOKIE_NAME` - имя cookie сессии, по умолчанию `ascm_session`.
- `AUTH_SESSION_TTL_DAYS` - TTL сессии в днях.
- `AUTH_COOKIE_SECURE` - secure-флаг cookie.

## Архитектура проекта

```text
client/
  src/app/                 # роутинг, layout приложения
  src/modules/             # подключаемые модули платформы
  src/modules/analytics/   # ExtBel Analytics: UI, настройки, виджеты, API-клиент
  src/pages/               # страницы маршрутов
  src/widgets/             # крупные UI-блоки и модели данных
  src/features/            # пользовательские сценарии: auth, users, devices, roles
  src/entities/            # доменные типы
  src/shared/              # api-клиент, ui-kit, config, утилиты

server/
  src/index.ts             # Express bootstrap, health, swagger, api router
  src/migrations.ts        # журнал миграций и запуск SQL-миграций
  src/modules/             # подключаемые backend-модули платформы
  src/modules/analytics/   # ExtBel Analytics backend: API, AI-анализ, scheduler, config
  src/routes.ts            # агрегатор HTTP API роутеров
  src/routes/              # legacy-router и доменные роутеры при дальнейшем выносе
  src/auth.ts              # cookie-сессии, политики пароля/email, guards прав
  src/schema.ts            # SQL текущей схемы и seed-данные PostgreSQL
  src/db.ts                # pg Pool и health query
  src/realtime.ts          # WebSocket broadcast
  src/openapi.ts           # OpenAPI 3.0 и Swagger UI
```

Frontend следует близкой к Feature-Sliced структуре: страницы собирают виджеты, виджеты используют shared-компоненты и API-слой. Общий HTTP-клиент находится в `client/src/shared/api/http.ts`; он добавляет `credentials: include`, сериализует JSON и выбрасывает `ApiError`.

## Основной функционал

### Личный кабинет

Шесть разделов по пользовательским задачам: Мой день, Календарь, События,
Профиль, Уведомления и Рабочие настройки. Личные работы используют общий источник
данных; события читаются явно по кнопке. Сохранение, отмена, ошибки загрузки и
черновики имеют отдельные состояния. См. [структуру и проверку ЛК](../profile-ui-review-2026-11-03.md).

### Конструктор схем

- конструктор схем содержит библиотеку электротехнических элементов: масляный выключатель, шинный разделитель, трансформатор, заземление, линейный выключатель, катодный разделитель и ПЗШ;
- для переключаемых элементов хранится состояние `on` / `off`, поэтому визуальное состояние элемента является частью данных схемы, а не отдельной кнопкой на холсте;
- визуальные компоненты реализованы inline-SVG внутри клиентского кода конструктора, без внешних SVG-файлов.

### Пользователи и роли

- CRUD пользователей: список, создание, обновление, удаление;
- разблокировка пользователя и сброс временных блокировок;
- CRUD ролей: список, создание, обновление, удаление;
- при удалении роли связанные пользователи автоматически переводятся на роль `Не определено`;
- системные роли `Администратор` и `Не определено` удалить нельзя;
- модель прав хранится в `roles.permissions` как JSONB;
- администратор имеет полный доступ через роль `Администратор` или `permissions.all = true`.

### Безопасность

- настройки пароля: минимальная длина, uppercase, digits, special chars;
- ограничение email-домена;
- TTL и idle timeout сессий;
- лимит параллельных сессий;
- временная блокировка после неудачных попыток входа;
- IP whitelist с правилами точного IP, wildcard (`192.168.1.*`) и IPv4 CIDR (`10.0.0.0/8`);
- просмотр и принудительное завершение активных сессий.

IP whitelist применяется на сервере при входе, регистрации и проверке активной сессии. Для уже авторизованных пользователей при включении whitelist сессии вне списка перестают проходить `requireAuth`.

Поля 2FA есть в схеме и UI-настройках, но полноценный enrollment/проверка TOTP-кодов пока не включены в login flow.

### Аварии и системные события

Обработка проходит в карточке на странице аварий: принятие, ручная оценка
состояния, необязательные наблюдение/осмотр/ремонт, отдельное завершение с
результатом. Работы не создаются автоматически. См. [руководство](../alarms/workflow.md).
Права проверяются сервером; история сохраняется в PostgreSQL.

### Ремонты и предупреждения

- ремонты: список, создание, обновление, удаление и перевод между статусами `planned`, `in-progress`, `completed`;
- при переводе ремонта в `in-progress` backend назначает исполнителем текущего пользователя;
- при возврате ремонта в `planned` исполнитель очищается;
- у ремонтов есть модальное окно деталей с полной информацией и комментариями;
- комментарии хранятся в `repair_comments`; счетчик на карточке считается по фактическим комментариям;
- список комментариев в модальном окне скроллится отдельно от поля отправки;
- в комментарии ремонта можно вставить персональный шаблон из ЛК;
- действия по ремонтам логируются в audit-журнал: создание, изменение, подтверждение, возврат в план, завершение, удаление и комментарии;
- предупреждения: список и изменение активности (`active`);
- изменения рассылаются клиентам через WebSocket-события `repairs:changed`, `warnings:changed` и персональные `notifications:new`.

Важно: создания и удаления предупреждений в API сейчас нет.

### Устройства, подстанции и карта

- `substations`, `devices`, `geo_data` создаются seed-скриптом;
- API сейчас предоставляет read-only эндпоинты:
  - `GET /api/substations`
  - `GET /api/devices`
  - `GET /api/geo-data`
- карта использует координаты из `geo_data`;
- раздел управления устройствами на клиенте уже вынесен в `client/src/widgets/devices-management`.

Для полного CRUD устройств/подстанций нужно добавить серверные `POST/PUT/DELETE` маршруты и связать их с UI-модалками.

### ExtBel Analytics

- Analytics вынесен в `client/src/modules/analytics` и `server/src/modules/analytics`;
- `/analytics` - основная страница модуля, `/analytics/settings` - админ-конструктор отрасли, табов, страниц и виджетов;
- `/statistics` оставлен как legacy-маршрут и использует dashboard из Analytics;
- серверный модуль имеет собственный entrypoint `server/src/modules/analytics/index.ts`, manifest, routers и workers;
- настройки страниц и виджетов хранятся в `analytics_module_settings.config` как JSONB;
- AI-анализ использует ежедневные отчеты `daily_reports`, строки `daily_report_rows`, активные warnings, repairs, пороги из `configuration_data_sections` и прогнозную baseline-модель;
- результаты AI сохраняются в `statistics_ai_analyses` и `statistics_ai_snapshots`;
- погодные данные берутся из Open-Meteo на `GET /api/weather/brest`;
- подробная документация модуля: `docs/analytics/README.md`;
- handoff для следующего ИИ-агента: `docs/analytics/AI_AGENT.md`.

### Конфигурации и интеграции

- `GET /api/configuration-data` возвращает секции необходимых данных;
- `PUT /api/configuration-data` сохраняет массив секций с `payload`, статусом готовности и порядком сортировки;
- изменения логируются в audit-журнал.

### Резервирование

Копии действительно содержат записи, но имеют лимит 1000 строк на таблицу,
неполный состав и ограничения восстановления. Не считать успешную проверку JSON
доказательством восстанавливаемости. См. [аудит](../reserves-audit-2026-11-03.md)
и [описание](../reserves.md).

## Trello

В проекте есть вспомогательные скрипты для работы с Trello:

- `scripts/sync-trello-tasks.mjs` - синхронизирует набор готовых и backlog-задач.
- `scripts/add-profile-settings-trello.mjs` - создает карточку `Личный кабинет: персонализированные настройки пользователя` с чеклистами по категориям.

Рекомендуемый список/колонка для проектных материалов в Trello: `Документация и материалы`. Туда удобно складывать ссылки на README, Swagger, ТЗ, Figma, доступы к окружениям и инструкции запуска.

## Роли и доступ

Seed-роли:

- `Администратор` - полный доступ;
- `Диспетчер` - аварии, просмотр устройств, базовые рабочие разделы;
- `Инженер` - устройства, конфигурации, аварии, журналы;
- `Наблюдатель` - в основном просмотр;
- `Не определено` - ограниченный доступ до назначения роли.

На фронтенде часть доступа дополнительно ограничивается роутами: `AdminRoute`, `AlarmsRoute`, `ConfigurationsRoute`. Серверные проверки остаются главным источником безопасности.

## Проверки качества

Полезные команды:

```bash
npm --prefix server run build
npm --prefix server run test:integration
npm --prefix client run build
npm --prefix client run lint
```

Перед изменением API желательно обновить `server/src/openapi.ts` и проверить, что Swagger JSON открывается без ошибок.

Integration smoke tests находятся в `server/test/integration/api.test.mjs`. Они ожидают запущенный API и проверяют health, auth, users, roles, alarms и repairs. Переменные окружения:

- `ASCM_API_BASE_URL` - базовый URL API, по умолчанию `http://localhost:4000`;
- `ASCM_TEST_ADMIN_LOGIN` - логин администратора, по умолчанию `petrova@scada.ru`;
- `ASCM_TEST_ADMIN_PASSWORD` - пароль, по умолчанию `dispatcher`.

## Технический долг и следующие шаги

- Добавить полноценные CRUD-эндпоинты для `devices`, `substations`, `geo_data`, если управление устройствами должно быть не только UI-уровня.
- Добавить enrollment и проверку TOTP-кодов для полноценного 2FA login flow.
- Продолжить постепенный перенос legacy-роутов из `server/src/routes/legacy-router.ts` в доменные модульные роутеры по образцу `server/src/modules`.
