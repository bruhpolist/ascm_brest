import type { Express } from 'express'

const json = (schema: unknown) => ({
  content: {
    'application/json': {
      schema,
    },
  },
})

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })

const ok = (description = 'Успешный ответ') => ({ description })

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'ASCM Brest API',
    version: '0.1.0',
    description:
      'API автоматизированной системы контроля и мониторинга электросетевой инфраструктуры Бреста. Авторизация выполняется через httpOnly cookie.',
  },
  servers: [
    {
      url: 'http://localhost:4000',
      description: 'Локальный API-сервер',
    },
  ],
  tags: [
    { name: 'Health', description: 'Проверки доступности API и БД' },
    { name: 'Auth', description: 'Регистрация, вход, сессии текущего пользователя' },
    { name: 'Profile', description: 'Профиль, пароль, персональные настройки и уведомления текущего пользователя' },
    { name: 'Users', description: 'CRUD пользователей. Требуется роль Администратор' },
    { name: 'Roles', description: 'CRUD ролей и прав. Требуется роль Администратор' },
    { name: 'Security', description: 'Политики безопасности и управление сессиями' },
    { name: 'Repairs', description: 'CRUD плановых ремонтов' },
    { name: 'Warnings', description: 'Предупреждения и рекомендации: чтение и изменение активности' },
    { name: 'Alarms', description: 'Аварии: чтение, создание и жизненный цикл' },
    { name: 'Directories', description: 'Справочные данные подстанций, устройств и геоданных' },
    { name: 'Analytics', description: 'ExtBel Analytics: настройки модуля, страницы, виджеты и ИИ-анализ' },
    { name: 'Statistics', description: 'Legacy-совместимость и погодные данные для аналитики' },
    { name: 'Configuration', description: 'Необходимые данные для интеграции' },
    { name: 'Reserves', description: 'Резервные копии, категории данных и проверка восстановления' },
    { name: 'Logs', description: 'Журналы авторизации и аудита. Требуется роль Администратор' },
  ],
  paths: {
    '/api/mqtt/analytics': {
      get: {
        tags: ['Analytics'], summary: 'Реальная история MQTT, качество данных, прогнозы и пороговые предупреждения',
        description: 'Retained исключены. Прогноз — краткосрочная линейная оценка последнего непрерывного участка, а не результат генерации ИИ.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'period', in: 'query', schema: { type: 'string', enum: ['hour', 'day', 'week'], default: 'day' } },
          { name: 'forecastMinutes', in: 'query', schema: { type: 'integer', enum: [15, 30, 60], default: 60 } },
          { name: 'topic', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: json(ref('MqttAnalysis')), 400: json(ref('ErrorResponse')), 401: ok('Требуется авторизация') },
      },
    },
    '/api/mqtt/analytics/weather': {
      get: {
        tags: ['Analytics'], summary: 'Текущая погода и прогноз по геолокации браузера',
        description: 'Open-Meteo. Координаты округляются до 2 знаков; кеш в памяти до 10 минут. Нет записи в БД и демонстрационных значений.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'latitude', in: 'query', required: true, schema: { type: 'number', minimum: -90, maximum: 90 } },
          { name: 'longitude', in: 'query', required: true, schema: { type: 'number', minimum: -180, maximum: 180 } },
        ],
        responses: { 200: json(ref('MqttLocationWeather')), 400: json(ref('ErrorResponse')), 401: ok('Требуется авторизация'), 502: json(ref('ErrorResponse')) },
      },
    },
    '/api/mqtt/analytics/ai': {
      post: {
        tags: ['Analytics'], summary: 'ИИ-рекомендации по агрегированной MQTT-сводке с сохранением результата',
        description: 'Асинхронный ручной запуск: HTTP 202 возвращает сохранённое задание без ожидания провайдера. Требуется allowExternalProcessing=true. Сырые payload, координаты и секреты не передаются модели. Статус и готовый отчёт — через GET /ai/status и событие mqtt:ai-changed.',
        security: [{ cookieAuth: [] }],
        requestBody: json({ type: 'object', required: ['allowExternalProcessing'], properties: {
          period: { type: 'string', enum: ['hour', 'day', 'week'], default: 'day' },
          forecastMinutes: { type: 'integer', enum: [15, 30, 60], default: 60 }, topic: { type: 'string' },
          allowExternalProcessing: { type: 'boolean', enum: [true] },
          weatherLocation: { type: 'object', required: ['latitude', 'longitude', 'coLocated'], properties: {
            latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 }, coLocated: { type: 'boolean', description: 'User confirms that browser location matches sensor installation' },
          } },
        } }),
        responses: { 202: json({ type: 'object', properties: { job: ref('MqttAiJob'), deduplicated: { type: 'boolean' } } }), 400: json(ref('ErrorResponse')), 401: ok('Требуется авторизация'), 503: json(ref('ErrorResponse')) },
      },
    },
    '/api/mqtt/analytics/ai/status': {
      get: {
        tags: ['Analytics'], summary: 'Фоновое задание MQTT-ИИ, готовый отчёт и расписание', security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'period', in: 'query', schema: { type: 'string', enum: ['hour','day','week'], default: 'day' } },
          { name: 'forecastMinutes', in: 'query', schema: { type: 'integer', enum: [15,30,60], default: 60 } },
          { name: 'topic', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: json({ type: 'object', properties: { job: { ...ref('MqttAiJob'), nullable: true }, report: { ...ref('MqttSavedAiReport'), nullable: true }, schedule: ref('MqttAiSchedule') } }), 400: json(ref('ErrorResponse')), 401: ok('Требуется авторизация') },
      },
    },
    '/api/mqtt/analytics/ai/schedule': {
      put: {
        tags: ['Analytics'], summary: 'Включение расписания и сохранение места фоновой погоды',
        description: 'Право Конфигурации/edit. Расписание каждые 3 часа по Europe/Minsk; анализ всех устройств за сутки, горизонт 60 минут. weatherLocation=null удаляет сохранённую точку.', security: [{ cookieAuth: [] }],
        requestBody: json({ type: 'object', properties: { enabled: { type: 'boolean' }, weatherLocation: { type: 'object', nullable: true, properties: { latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 }, coLocated: { type: 'boolean' } } } } }),
        responses: { 204: ok('Расписание сохранено'), 400: json(ref('ErrorResponse')), 401: ok('Требуется авторизация'), 403: ok('Недостаточно прав') },
      },
    },
    '/api/mqtt/settings': {
      get: {
        tags: ['Configuration'], summary: 'Все текущие MQTT-показатели с независимыми порогами',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'object', properties: { metrics: { type: 'array', items: ref('MqttMetricSetting') } } }), 401: ok('Требуется авторизация') },
      },
      put: {
        tags: ['Configuration'], summary: 'Сохранить диапазоны графиков и критические пороги MQTT',
        description: 'Право Конфигурации/edit. Пустые границы передаются как null. min < max; criticalDirection задаёт включительное сравнение above (>=) или below (<=).',
        security: [{ cookieAuth: [] }],
        requestBody: json({ type: 'object', required: ['metrics'], properties: { metrics: { type: 'array', items: ref('MqttMetricSetting') } } }),
        responses: { 200: json({ type: 'object', properties: { metrics: { type: 'array', items: ref('MqttMetricSetting') } } }), 400: json(ref('ErrorResponse')), 403: ok('Недостаточно прав') },
      },
    },
    '/api/mqtt/status': {
      get: {
        tags: ['Analytics'],
        summary: 'Состояние подключения и подписки MQTT',
        security: [{ cookieAuth: [] }],
        responses: {
          200: { description: 'Состояние worker без параметров доступа', ...json(ref('MqttStatus')) },
          401: ok('Требуется авторизация'),
        },
      },
    },
    '/api/mqtt/devices': {
      get: {
        tags: ['Analytics'], summary: 'Последнее значение каждого показателя устройств lora',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'topic', in: 'query', schema: { type: 'string' }, description: 'Точное совпадение топика для детальной страницы; без него возвращаются все устройства' }],
        responses: {
          200: { description: 'Устройства и состояние подключения', ...json({ type: 'object', properties: {
            devices: { type: 'array', items: ref('MqttTelemetryDevice') }, status: ref('MqttStatus'),
          } }) },
          401: ok('Требуется авторизация'),
        },
      },
    },
    '/api/mqtt/history': {
      get: {
        tags: ['Analytics'], summary: 'Агрегированные показатели по времени получения сервером',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'period', in: 'query', schema: { type: 'string', enum: ['15m', 'hour', '6h', 'day', 'week', 'month', 'custom'], default: 'day' }, description: 'Короткие, стандартные или произвольные интервалы; детализация адаптируется автоматически' },
          { name: 'start', in: 'query', schema: { type: 'string', format: 'date-time' }, description: 'Обязателен при period=custom; интервал от 1 секунды до 366 дней' },
          { name: 'end', in: 'query', schema: { type: 'string', format: 'date-time' }, description: 'Конец периода; обязателен при custom, иначе текущий момент' },
          { name: 'topic', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Диапазон времени и ряды измерений', ...json(ref('MqttHistoryResponse')) },
          400: ok('Некорректный период или дата'), 401: ok('Требуется авторизация'),
        },
      },
    },
    '/api/mqtt/messages': {
      get: {
        tags: ['Analytics'],
        summary: 'Полная история lora с курсорной пагинацией и предыдущим payload',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 } },
          { name: 'topic', in: 'query', description: 'Точное совпадение топика', schema: { type: 'string' } },
          { name: 'before', in: 'query', schema: { type: 'string', pattern: '^[1-9][0-9]*$' }, description: 'ID nextCursor предыдущей страницы' },
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 200 }, description: 'Поиск по топику и содержимому во всей истории' },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
        ],
        responses: {
          200: { description: 'Сообщения и состояние worker', ...json({ type: 'object', properties: {
            status: ref('MqttStatus'), messages: { type: 'array', items: ref('MqttMessage') },
            hasMore: { type: 'boolean' }, nextCursor: { type: 'string', nullable: true },
          } }) },
          400: ok('Некорректные параметры'),
          401: ok('Требуется авторизация'),
        },
      },
    },
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Проверить доступность API',
        responses: { 200: json(ref('HealthStatus')) },
      },
    },
    '/health/db': {
      get: {
        tags: ['Health'],
        summary: 'Проверить подключение к PostgreSQL',
        responses: { 200: json(ref('DatabaseHealthStatus')) },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Зарегистрировать пользователя и создать сессию',
        requestBody: json(ref('RegisterRequest')),
        responses: {
          201: json(ref('AuthResponse')),
          400: json(ref('ErrorResponse')),
          409: json(ref('ErrorResponse')),
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Войти по email и паролю',
        requestBody: json(ref('LoginRequest')),
        responses: {
          200: json(ref('AuthResponse')),
          400: json(ref('ErrorResponse')),
          401: json(ref('ErrorResponse')),
          403: json(ref('ErrorResponse')),
          423: json(ref('LoginBlockedResponse')),
          429: json(ref('ErrorResponse')),
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Получить текущего пользователя',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('AuthResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/auth/session-policy': {
      get: {
        tags: ['Auth'],
        summary: 'Получить политику idle timeout для текущей сессии',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('SessionPolicy')) },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Завершить текущую сессию',
        responses: { 204: ok('Сессия завершена') },
      },
    },
    '/api/auth/idle-timeout': {
      post: {
        tags: ['Auth'],
        summary: 'Завершить сессию из-за бездействия',
        responses: { 204: ok('Сессия завершена') },
      },
    },
    '/api/profile': {
      get: {
        tags: ['Profile'],
        summary: 'Получить профиль текущего пользователя',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('Profile')) },
      },
      patch: {
        tags: ['Profile'],
        summary: 'Обновить ФИО и аватар текущего пользователя',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('ProfileUpdateRequest')),
        responses: { 200: json(ref('AuthResponse')), 400: json(ref('ErrorResponse')) },
      },
    },
    '/api/profile/password': {
      patch: {
        tags: ['Profile'],
        summary: 'Изменить пароль текущего пользователя',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('PasswordUpdateRequest')),
        responses: { 204: ok('Пароль изменен'), 400: json(ref('ErrorResponse')) },
      },
    },
    '/api/profile/notification-settings': {
      get: {
        tags: ['Profile'],
        summary: 'Получить персональные настройки уведомлений',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('NotificationSettings')), 401: json(ref('ErrorResponse')) },
      },
      put: {
        tags: ['Profile'],
        summary: 'Сохранить персональные настройки уведомлений',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('NotificationSettings')),
        responses: { 200: json(ref('NotificationSettings')), 400: json(ref('ErrorResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/profile/workspace-settings': {
      get: {
        tags: ['Profile'],
        summary: 'Получить настройки рабочего пространства ЛК',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('WorkspaceSettings')), 401: json(ref('ErrorResponse')) },
      },
      put: {
        tags: ['Profile'],
        summary: 'Сохранить настройки рабочего пространства ЛК',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('WorkspaceSettings')),
        responses: { 200: json(ref('WorkspaceSettings')), 400: json(ref('ErrorResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/profile/repairs': {
      get: {
        tags: ['Profile'],
        summary: 'Получить ремонты, назначенные текущему пользователю',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('Repair') }), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/profile/notifications': {
      get: {
        tags: ['Profile'],
        summary: 'Получить ленту уведомлений текущего пользователя',
        description:
          'Возвращает события для центра уведомлений в шапке и умной ленты ЛК. Поддерживает фильтрацию по доменной группе и статусу прочтения. Новые события также доставляются через WebSocket `notifications:new`.',
        security: [{ cookieAuth: [] }],
        parameters: [
          {
            name: 'limit',
            in: 'query',
            description: 'Максимальное количество событий в ответе. Сервер ограничивает значение диапазоном 1-50.',
            schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
          },
          {
            name: 'type',
            in: 'query',
            description:
              '`alarms` выбирает типы `alarm_*`, `repairs` - `repair_*`, `devices` - аудит устройств, `system` - системные уведомления.',
            schema: { type: 'string', enum: ['all', 'alarms', 'repairs', 'devices', 'system'], default: 'all' },
          },
          {
            name: 'status',
            in: 'query',
            description: 'Фильтр состояния прочтения уведомления.',
            schema: { type: 'string', enum: ['all', 'unread', 'read'], default: 'all' },
          },
        ],
        responses: { 200: json(ref('ProfileNotificationsResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/profile/notifications/read': {
      post: {
        tags: ['Profile'],
        summary: 'Отметить уведомления текущего пользователя прочитанными',
        description:
          'Используется действием `Прочитать все` в центре событий. Возвращает актуальный счетчик непрочитанных уведомлений.',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('UnreadCountResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/profile/notifications/{id}/read': {
      post: {
        tags: ['Profile'],
        summary: 'Отметить одно уведомление текущего пользователя прочитанным',
        description:
          'Используется при просмотре уведомления: наведение, фокус или переход к связанному объекту переводят событие из `unread` в `read`.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: { 200: json(ref('UnreadCountResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'Список пользователей',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('AdminUser') }) },
      },
      post: {
        tags: ['Users'],
        summary: 'Создать пользователя',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('UserWriteRequest')),
        responses: { 201: json(ref('IdResponse')), 400: json(ref('ErrorResponse')) },
      },
    },
    '/api/users/{id}': {
      put: {
        tags: ['Users'],
        summary: 'Обновить пользователя',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        requestBody: json(ref('UserWriteRequest')),
        responses: { 200: json(ref('IdResponse')), 400: json(ref('ErrorResponse')), 404: json(ref('ErrorResponse')) },
      },
      delete: {
        tags: ['Users'],
        summary: 'Удалить пользователя',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        responses: { 204: ok('Пользователь удален'), 400: json(ref('ErrorResponse')), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/users/{id}/unblock': {
      post: {
        tags: ['Users'],
        summary: 'Разблокировать пользователя',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        responses: { 200: json(ref('IdResponse')), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/roles': {
      get: {
        tags: ['Roles'],
        summary: 'Список ролей',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('Role') }) },
      },
      post: {
        tags: ['Roles'],
        summary: 'Создать роль',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('RoleWriteRequest')),
        responses: { 201: json(ref('Role')) },
      },
    },
    '/api/roles/{id}': {
      put: {
        tags: ['Roles'],
        summary: 'Обновить роль',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        requestBody: json(ref('RoleWriteRequest')),
        responses: { 200: json(ref('Role')), 404: json(ref('ErrorResponse')) },
      },
      delete: {
        tags: ['Roles'],
        summary: 'Удалить роль',
        description:
          'Связанные пользователи автоматически переводятся на системную роль "Не определено". Системные роли "Администратор" и "Не определено" удалить нельзя.',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        responses: {
          204: ok('Роль удалена'),
          400: json(ref('ErrorResponse')),
          404: json(ref('ErrorResponse')),
          500: json(ref('ErrorResponse')),
        },
      },
    },
    '/api/security/settings': {
      get: {
        tags: ['Security'],
        summary: 'Получить настройки безопасности',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('SecuritySettings')) },
      },
      put: {
        tags: ['Security'],
        summary: 'Обновить настройки безопасности',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('SecuritySettings')),
        responses: { 200: json(ref('SecuritySettings')), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/security/sessions': {
      get: {
        tags: ['Security'],
        summary: 'Активные сессии пользователей',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('UserSession') }) },
      },
      delete: {
        tags: ['Security'],
        summary: 'Завершить все сессии',
        security: [{ cookieAuth: [] }],
        responses: { 204: ok('Все сессии завершены') },
      },
    },
    '/api/security/sessions/{id}': {
      delete: {
        tags: ['Security'],
        summary: 'Завершить конкретную сессию',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        responses: { 204: ok('Сессия завершена') },
      },
    },
    '/api/repairs': {
      get: {
        tags: ['Repairs'],
        summary: 'Список ремонтов',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('Repair') }) },
      },
      post: {
        tags: ['Repairs'],
        summary: 'Создать ремонт',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('RepairWriteRequest')),
        responses: { 201: json(ref('Repair')), 400: json(ref('ErrorResponse')) },
      },
    },
    '/api/repairs/{id}': {
      put: {
        tags: ['Repairs'],
        summary: 'Обновить ремонт',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        requestBody: json(ref('RepairWriteRequest')),
        responses: { 200: json(ref('Repair')), 400: json(ref('ErrorResponse')), 404: json(ref('ErrorResponse')) },
      },
      delete: {
        tags: ['Repairs'],
        summary: 'Удалить ремонт',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        responses: { 204: ok('Ремонт удален'), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/repairs/{id}/comments': {
      get: {
        tags: ['Repairs'],
        summary: 'Получить комментарии ремонта',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        responses: { 200: json({ type: 'array', items: ref('RepairComment') }), 404: json(ref('ErrorResponse')) },
      },
      post: {
        tags: ['Repairs'],
        summary: 'Добавить комментарий к ремонту',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        requestBody: json(ref('RepairCommentCreateRequest')),
        responses: { 201: json(ref('RepairComment')), 400: json(ref('ErrorResponse')), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/warnings': {
      get: {
        tags: ['Warnings'],
        summary: 'Список предупреждений',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('Warning') }) },
      },
    },
    '/api/warnings/{id}': {
      patch: {
        tags: ['Warnings'],
        summary: 'Изменить активность предупреждения',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        requestBody: json(ref('WarningUpdateRequest')),
        responses: { 200: json(ref('Warning')), 400: json(ref('ErrorResponse')), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/alarms': {
      get: {
        tags: ['Alarms'],
        summary: 'Список аварий с пагинацией и сводкой',
        security: [{ cookieAuth: [] }],
        parameters: [ref('PageQueryParameter'), ref('LimitQueryParameter'), ref('AlarmStatusQueryParameter'), ref('AlarmPriorityQueryParameter')],
        responses: { 200: json(ref('AlarmListResponse')) },
      },
      post: {
        tags: ['Alarms'],
        summary: 'Создать аварию вручную',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('AlarmCreateRequest')),
        responses: { 201: json(ref('IdResponse')), 400: json(ref('ErrorResponse')) },
      },
    },
    '/api/alarms/{id}/confirm': {
      post: {
        tags: ['Alarms'],
        summary: 'Принять аварию в работу',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        responses: { 200: json(ref('IdResponse')), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/alarms/{id}/priority': {
      patch: {
        tags: ['Alarms'],
        summary: 'Изменить приоритет аварии',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        requestBody: json(ref('AlarmPriorityUpdateRequest')),
        responses: { 200: json(ref('AlarmPriorityUpdateResponse')), 400: json(ref('ErrorResponse')), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/alarms/{id}/close': {
      post: {
        tags: ['Alarms'],
        summary: 'Закрыть аварию',
        security: [{ cookieAuth: [] }],
        parameters: [ref('IdPathParameter')],
        responses: { 200: json(ref('IdResponse')), 404: json(ref('ErrorResponse')) },
      },
    },
    '/api/system-events': {
      get: {
        tags: ['Alarms'],
        summary: 'Лента системных событий по авариям',
        security: [{ cookieAuth: [] }],
        parameters: [ref('PageQueryParameter'), ref('LimitQueryParameter')],
        responses: { 200: json(ref('SystemEventsResponse')) },
      },
    },
    '/api/substations': {
      get: {
        tags: ['Directories'],
        summary: 'Список подстанций',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('Substation') }) },
      },
    },
    '/api/devices': {
      get: {
        tags: ['Directories'],
        summary: 'Список устройств',
        description: 'На текущем этапе API поддерживает только чтение устройств. UI управления устройствами использует эти данные как справочник.',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('Device') }) },
      },
    },
    '/api/geo-data': {
      get: {
        tags: ['Directories'],
        summary: 'Геоданные для карты',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('GeoData') }) },
      },
    },
    '/api/weather/brest': {
      get: {
        tags: ['Statistics'],
        summary: 'Погода и прогноз нагрузки для Бреста',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('WeatherResponse')), 502: json(ref('ErrorResponse')) },
      },
    },
    '/api/analytics/settings': {
      get: {
        tags: ['Analytics'],
        summary: 'Получить настройки модуля Analytics',
        description:
          'Возвращает отраслевую сборку, видимые табы и конфигурацию страниц с выбранными виджетами.',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('AnalyticsModuleSettings')), 401: json(ref('ErrorResponse')) },
      },
      put: {
        tags: ['Analytics'],
        summary: 'Сохранить настройки модуля Analytics',
        description:
          'Требуется роль Администратор. Сервер нормализует industry, tabs, page ids и список widgetIds перед сохранением в analytics_module_settings.',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('AnalyticsModuleSettings')),
        responses: {
          200: json(ref('AnalyticsModuleSettings')),
          400: json(ref('ErrorResponse')),
          401: json(ref('ErrorResponse')),
        },
      },
    },
    '/api/analytics/ai-analysis/latest': {
      get: {
        tags: ['Analytics'],
        summary: 'Получить последний snapshot ИИ-анализа',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('AnalyticsAiAnalysisRecord')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/analytics/ai-analysis/run': {
      post: {
        tags: ['Analytics'],
        summary: 'Запустить ИИ-анализ вручную',
        description:
          'Требуется роль Администратор. Анализирует daily reports, warnings, repairs и forecast baseline. При ошибке OpenRouter может вернуть fallback snapshot.',
        security: [{ cookieAuth: [] }],
        responses: {
          200: json(ref('AnalyticsAiAnalysisRecord')),
          401: json(ref('ErrorResponse')),
          502: json(ref('AnalyticsAiAnalysisErrorResponse')),
        },
      },
    },
    '/api/statistics/ai-analysis/latest': {
      get: {
        deprecated: true,
        tags: ['Statistics'],
        summary: 'Legacy alias: последний snapshot ИИ-анализа',
        description: 'Используйте `GET /api/analytics/ai-analysis/latest`.',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('AnalyticsAiAnalysisRecord')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/statistics/ai-analysis/run': {
      post: {
        deprecated: true,
        tags: ['Statistics'],
        summary: 'Legacy alias: запуск ИИ-анализа',
        description: 'Используйте `POST /api/analytics/ai-analysis/run`.',
        security: [{ cookieAuth: [] }],
        responses: {
          200: json(ref('AnalyticsAiAnalysisRecord')),
          401: json(ref('ErrorResponse')),
          502: json(ref('AnalyticsAiAnalysisErrorResponse')),
        },
      },
    },
    '/api/configuration-data': {
      get: {
        tags: ['Configuration'],
        summary: 'Получить секции необходимых данных',
        security: [{ cookieAuth: [] }],
        responses: { 200: json({ type: 'array', items: ref('ConfigurationSection') }) },
      },
      put: {
        tags: ['Configuration'],
        summary: 'Сохранить секции необходимых данных',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('ConfigurationSaveRequest')),
        responses: { 200: json(ref('OkResponse')), 400: json(ref('ErrorResponse')) },
      },
    },
    '/api/reserves/options': {
      get: {
        tags: ['Reserves'],
        summary: 'Получить категории и пресеты резервирования',
        description:
          'Возвращает доступные категории данных текущего проекта и пресеты для создания резервной копии.',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('ReserveOptionsResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/reserves/latest': {
      get: {
        tags: ['Reserves'],
        summary: 'Получить состояние резервирования и последнюю копию',
        security: [{ cookieAuth: [] }],
        responses: { 200: json(ref('ReserveStatusResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/reserves': {
      post: {
        tags: ['Reserves'],
        summary: 'Создать резервную копию выбранных категорий',
        description:
          'Требуется право редактирования конфигураций. Сервер сохраняет JSON-снимок выбранных таблиц и клиентский payload при необходимости.',
        security: [{ cookieAuth: [] }],
        requestBody: json(ref('ReserveCreateRequest')),
        responses: {
          201: json(ref('ReserveInfo')),
          400: json(ref('ErrorResponse')),
          401: json(ref('ErrorResponse')),
        },
      },
    },
    '/api/reserves/verify-restore': {
      post: {
        tags: ['Reserves'],
        summary: 'Проверить читаемость последней резервной копии',
        security: [{ cookieAuth: [] }],
        responses: {
          200: json(ref('ReserveVerifyResponse')),
          404: json(ref('ErrorResponse')),
          422: json(ref('ErrorResponse')),
        },
      },
    },
    '/api/reserves/apply-latest': {
      post: {
        tags: ['Reserves'],
        summary: 'Применить последнюю резервную копию',
        description:
          'Требуется право редактирования конфигураций. Сервер берет последний JSON-снимок из reserves и заменяет данные таблиц, перечисленных в манифесте резервной копии.',
        security: [{ cookieAuth: [] }],
        responses: {
          200: json(ref('ReserveApplyResponse')),
          404: json(ref('ErrorResponse')),
          422: json(ref('ErrorResponse')),
        },
      },
    },
    '/api/logs': {
      get: {
        tags: ['Logs'],
        summary: 'Получить журнал авторизации или аудит действий',
        security: [{ cookieAuth: [] }],
        parameters: [ref('PageQueryParameter'), ref('LimitQueryParameter'), ref('LogsScopeQueryParameter')],
        responses: { 200: json(ref('LogsResponse')) },
      },
    },
  },
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'ascm_session',
      },
    },
    parameters: {
      IdPathParameter: { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
      PageQueryParameter: { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
      LimitQueryParameter: { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
      AlarmStatusQueryParameter: { name: 'status', in: 'query', schema: { type: 'string', enum: ['all', 'active', 'accepted', 'closed'], default: 'all' } },
      AlarmPriorityQueryParameter: { name: 'priority', in: 'query', schema: { type: 'string', enum: ['all', 'Критичная', 'Высокая', 'Средняя', 'Низкая'], default: 'all' } },
      LogsScopeQueryParameter: { name: 'scope', in: 'query', schema: { type: 'string', enum: ['auth', 'audit'], default: 'auth' } },
    },
    schemas: {
      MqttLocationWeather: { type: 'object', properties: {
        latitude: { type: 'number' }, longitude: { type: 'number' },
        ...Object.fromEntries(['temperature', 'apparentTemperature', 'humidity', 'windSpeed', 'pressure', 'precipitation'].map(key => [key, { type: 'number' }])),
        ...Object.fromEntries(['time', 'fetchedAt'].map(key => [key, { type: 'string', format: 'date-time' }])),
        timezone: { type: 'string' }, location: { type: 'string' }, description: { type: 'string' }, thunderstorm: { type: 'boolean' },
        hourly: { type: 'array', items: { type: 'object', properties: { time: { type: 'string', format: 'date-time' }, temperature: { type: 'number' } } } },
        days: { type: 'array', items: { type: 'object', properties: {
          time: { type: 'string', format: 'date-time' }, label: { type: 'string' }, description: { type: 'string' },
          temperature: { type: 'number' }, temperatureMin: { type: 'number' }, precipitation: { type: 'number' }, windSpeed: { type: 'number' },
        } } },
      } },
      MqttAnalysis: { type: 'object', properties: {
        generatedAt: { type: 'string', format: 'date-time' }, from: { type: 'string', format: 'date-time' }, to: { type: 'string', format: 'date-time' },
        period: { type: 'string', enum: ['hour', 'day', 'week'] }, topic: { type: 'string' }, forecastMinutes: { type: 'number' }, bucketSeconds: { type: 'number' },
        counts: { type: 'object', properties: { messages: { type: 'integer' }, retained: { type: 'integer' }, ordinary: { type: 'integer' } } },
        metrics: { type: 'array', items: { type: 'object', properties: {
          topic: { type: 'string' }, key: { type: 'string' }, label: { type: 'string' }, unit: { type: 'string' },
          lastValue: { type: 'number', nullable: true }, lastAt: { type: 'string', format: 'date-time', nullable: true },
          sampleCount: { type: 'integer' }, cadenceSeconds: { type: 'number', nullable: true }, stale: { type: 'boolean', nullable: true },
          points: { type: 'array', items: { type: 'object' } }, forecast: { type: 'object', description: 'points, slopePerHour, residualStd, horizonMinutes, thresholdCrossingAt или reason при отказе от прогноза' },
          latestState: { type: 'object', nullable: true, description: 'Последнее обычное дискретное состояние, предыдущее значение и число переходов' },
          warnings: { type: 'array', items: { type: 'object' } }, limits: { type: 'object' },
        } } },
        aiConfigured: { type: 'boolean' }, aiDestination: { type: 'string' }, aiLatest: { ...ref('MqttSavedAiReport'), nullable: true },
      } },
      MqttAiJob: { type: 'object', properties: {
        id: { type: 'string' }, status: { type: 'string', enum: ['queued','running','completed','failed'] }, triggerType: { type: 'string', enum: ['manual','scheduled'] },
        createdAt: { type: 'string', format: 'date-time' }, startedAt: { type: 'string', format: 'date-time', nullable: true }, finishedAt: { type: 'string', format: 'date-time', nullable: true },
        analysisId: { type: 'string', nullable: true }, error: { type: 'string', nullable: true },
      } },
      MqttAiSchedule: { type: 'object', properties: {
        enabled: { type: 'boolean' }, configured: { type: 'boolean' }, timezone: { type: 'string', example: 'Europe/Minsk' }, hours: { type: 'array', items: { type: 'integer' }, example: [0,3,6,9,12,15,18,21] },
        nextRunAt: { type: 'string', format: 'date-time', nullable: true }, weatherConfigured: { type: 'boolean' }, weatherCoLocated: { type: 'boolean' }, updatedAt: { type: 'string', format: 'date-time' },
      } },
      MqttSavedAiReport: { type: 'object', properties: {
        id: { type: 'string' }, model: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' },
        sourceUntil: { type: 'string', format: 'date-time' }, sourceLastAt: { type: 'string', format: 'date-time', nullable: true },
        result: ref('MqttAiReport'), outdated: { type: 'boolean' },
      } },
      MqttAiReport: { type: 'object', properties: {
        version: { type: 'integer', enum: [2] }, summary: { type: 'string' },
        summarySections: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, text: { type: 'string' } } } },
        forecastWindow: { type: 'object', properties: { period: { type: 'string', enum: ['day'] }, from: { type: 'string', format: 'date-time' }, to: { type: 'string', format: 'date-time' } } },
        warnings: { type: 'array', items: { type: 'object', properties: { metricId: { type: 'string', nullable: true }, severity: { type: 'string', enum: ['critical','warning','info'] }, text: { type: 'string' } } } },
        recommendations: { type: 'array', items: { type: 'string' } }, limitations: { type: 'array', items: { type: 'string' } },
        validationNotes: { type: 'array', items: { type: 'string' }, description: 'Части ответа, которые не удалось проверить или получить от модели.' },
        metricAssessments: { type: 'array', items: { type: 'object', properties: { origin: { type: 'string', enum: ['rules'], description: 'Фактическая автоматическая проверка вместо отсутствующей оценки ИИ.' }, metricId: { type: 'string' }, status: { type: 'string', enum: ['critical','attention','observing','no_data'] }, assessment: { type: 'string' } } } },
        findings: { type: 'array', items: { type: 'object', properties: {
          origin: { type: 'string', enum: ['rules'] }, title: { type: 'string' }, severity: { type: 'string', enum: ['critical','warning','info'] },
          metricIds: { type: 'array', items: { type: 'string' } },
          evidence: { type: 'array', items: { type: 'string' } }, possibleCauses: { type: 'array', items: { type: 'string' } }, actions: { type: 'array', items: { type: 'string' } }, verification: { type: 'string' },
        } } },
        forecasts: { type: 'array', items: { type: 'object', properties: {
          metricId: { type: 'string' }, status: { type: 'string', enum: ['available','unavailable'] }, reason: { type: 'string' }, assumptions: { type: 'array', items: { type: 'string' } },
          sourceAt: { type: 'string', format: 'date-time', nullable: true }, sourceValue: { type: 'number', nullable: true },
          points: { type: 'array', items: { type: 'object', properties: { time: { type: 'string', format: 'date-time' }, value: { type: 'number' } } } },
        } } },
        weatherSource: { type: 'object', nullable: true, properties: { time: { type: 'string', format: 'date-time' }, coLocated: { type: 'boolean' } } },
        weatherImpact: { type: 'object', nullable: true, properties: {
          summary: { type: 'string' }, limitations: { type: 'array', items: { type: 'string' } },
          systemImpacts: { type: 'array', items: { type: 'object', properties: {
            title: { type: 'string' }, severity: { type: 'string', enum: ['critical','warning','info'] }, evidence: { type: 'string' }, action: { type: 'string' }, metricIds: { type: 'array', items: { type: 'string' } },
          } } },
          factors: { type: 'array', items: { type: 'object', properties: {
            factor: { type: 'string', enum: ['temperature','humidity','wind','precipitation','storm'] }, severity: { type: 'string', enum: ['critical','warning','info'] }, assessment: { type: 'string' }, action: { type: 'string' }, metricIds: { type: 'array', items: { type: 'string' } },
          } } },
        } },
      } },
      MqttMetricSetting: {
        type: 'object', required: ['topic', 'key', 'min', 'max', 'critical', 'criticalDirection'], properties: {
          topic: { type: 'string' }, key: { type: 'string' },
          min: { type: 'number', nullable: true }, max: { type: 'number', nullable: true }, critical: { type: 'number', nullable: true },
          criticalDirection: { type: 'string', enum: ['above', 'below'] },
          label: { type: 'string', readOnly: true }, unit: { type: 'string', readOnly: true }, deviceName: { type: 'string', readOnly: true },
          currentValue: { type: 'number', nullable: true, readOnly: true }, updatedAt: { type: 'string', format: 'date-time', readOnly: true },
          retained: { type: 'boolean', readOnly: true }, isCritical: { type: 'boolean', readOnly: true },
        },
      },
      MqttTelemetryDevice: {
        type: 'object', properties: {
          topic: { type: 'string' }, deviceId: { type: 'string' }, name: { type: 'string' },
          lastReceivedAt: { type: 'string', format: 'date-time' }, retained: { type: 'boolean' },
          fields: { type: 'array', items: { type: 'object', properties: {
            key: { type: 'string' }, label: { type: 'string' }, unit: { type: 'string' },
            value: { oneOf: [{ type: 'number' }, { type: 'string' }] }, chart: { type: 'boolean' },
            updatedAt: { type: 'string', format: 'date-time' },
            numericValue: { type: 'number' }, isCritical: { type: 'boolean' },
            limits: { type: 'object', properties: {
              min: { type: 'number', nullable: true }, max: { type: 'number', nullable: true }, critical: { type: 'number', nullable: true },
              criticalDirection: { type: 'string', enum: ['above', 'below'] },
            } },
          } } },
        },
      },
      MqttHistoryResponse: {
        type: 'object', properties: {
          from: { type: 'string', format: 'date-time' }, to: { type: 'string', format: 'date-time' },
          bucketSeconds: { type: 'integer' },
          series: { type: 'array', items: { type: 'object', properties: {
            topic: { type: 'string' }, key: { type: 'string' }, label: { type: 'string' }, unit: { type: 'string' },
            points: { type: 'array', items: { type: 'object', properties: {
              time: { type: 'string', format: 'date-time' }, average: { type: 'number' },
              min: { type: 'number' }, max: { type: 'number' }, count: { type: 'integer' },
            } } },
          } } },
        },
      },
      MqttStatus: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' }, connected: { type: 'boolean' }, subscribed: { type: 'boolean' },
          topic: { type: 'string' }, lastError: { type: 'string', nullable: true },
          lastMessageAt: { type: 'string', format: 'date-time', nullable: true },
          lastStoredAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      MqttMessage: {
        type: 'object',
        properties: {
          id: { type: 'string' }, topic: { type: 'string' }, rawPayload: { type: 'string' },
          encoding: { type: 'string', enum: ['utf8', 'base64'] },
          parsedPayload: { nullable: true, description: 'Любое JSON-значение; null для не-JSON payload' },
          deviceTopic: { type: 'string', description: 'Общий ключ lora/EUI для нескольких скалярных топиков прибора' },
          telemetryPayload: { type: 'object', description: 'Нормализованные показатели; исходные данные сохранены в parsedPayload/rawPayload' },
          previousPayload: { nullable: true, description: 'Payload предыдущего сообщения этого топика, независимо от фильтров текущей страницы' },
          qos: { type: 'integer', minimum: 0, maximum: 2 }, retained: { type: 'boolean' },
          receivedAt: { type: 'string', format: 'date-time' },
        },
      },
      ErrorResponse: { type: 'object', properties: { message: { type: 'string' } }, required: ['message'] },
      OkResponse: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] },
      IdResponse: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      HealthStatus: { type: 'object', properties: { status: { type: 'string', example: 'ok' } }, required: ['status'] },
      DatabaseHealthStatus: { type: 'object', properties: { status: { type: 'string' }, databaseTime: { type: 'string', format: 'date-time' } }, required: ['status', 'databaseTime'] },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          avatarUrl: { type: 'string', nullable: true },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          position: { type: 'string' },
        },
        required: ['id', 'firstName', 'lastName', 'email', 'position'],
      },
      AuthResponse: { type: 'object', properties: { user: ref('User') }, required: ['user'] },
      RegisterRequest: {
        type: 'object',
        properties: { fullName: { type: 'string' }, email: { type: 'string' }, password: { type: 'string' }, roleName: { type: 'string', default: 'Не определено' } },
        required: ['fullName', 'email', 'password'],
      },
      LoginRequest: { type: 'object', properties: { login: { type: 'string' }, password: { type: 'string' } }, required: ['login', 'password'] },
      LoginBlockedResponse: { allOf: [ref('ErrorResponse'), { type: 'object', properties: { blockedUntil: { type: 'string', format: 'date-time' }, reason: { type: 'string' } } }] },
      SessionPolicy: { type: 'object', properties: { isIdleTimeoutEnabled: { type: 'boolean' }, timeoutMinutes: { type: 'integer' } }, required: ['isIdleTimeoutEnabled', 'timeoutMinutes'] },
      Profile: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          avatarUrl: { type: 'string', nullable: true },
          fullName: { type: 'string' },
          email: { type: 'string' },
          roleName: { type: 'string' },
          roleDescription: { type: 'string' },
          permissions: { type: 'object', additionalProperties: true },
        },
      },
      ProfileUpdateRequest: { type: 'object', properties: { fullName: { type: 'string' }, avatarUrl: { type: 'string', nullable: true } }, required: ['fullName'] },
      PasswordUpdateRequest: { type: 'object', properties: { currentPassword: { type: 'string' }, newPassword: { type: 'string' } }, required: ['currentPassword', 'newPassword'] },
      NotificationType: {
        type: 'string',
        enum: [
          'alarm_created',
          'alarm_updated',
          'alarm_priority_changed',
          'repair_assigned',
          'repair_status_changed',
          'repair_comment',
          'audit_device_action',
          'backup_failed',
          'system',
        ],
      },
      NotificationSettings: {
        type: 'object',
        description:
          'Персональные настройки уведомлений текущего пользователя. Клиент может применять ролевые пресеты, но сохраняет итоговые значения через этот контракт.',
        properties: {
          enabled: { type: 'boolean' },
          alarmPriorities: { type: 'array', items: { type: 'string', enum: ['Критичная', 'Высокая', 'Средняя', 'Низкая'] } },
          alarmNewEnabled: { type: 'boolean' },
          alarmUpdatesEnabled: { type: 'boolean' },
          repairAssignedEnabled: { type: 'boolean' },
          repairCommentsEnabled: { type: 'boolean' },
          repairStatusEnabled: { type: 'boolean' },
          deviceAuditEnabled: { type: 'boolean' },
          quietHoursEnabled: { type: 'boolean' },
          quietHoursStart: { type: 'string', example: '22:00' },
          quietHoursEnd: { type: 'string', example: '07:00' },
        },
        required: [
          'enabled',
          'alarmPriorities',
          'alarmNewEnabled',
          'alarmUpdatesEnabled',
          'repairAssignedEnabled',
          'repairCommentsEnabled',
          'repairStatusEnabled',
          'deviceAuditEnabled',
          'quietHoursEnabled',
          'quietHoursStart',
          'quietHoursEnd',
        ],
      },
      WorkspaceSettings: {
        type: 'object',
        properties: {
          shiftStart: { type: 'string', example: '08:00' },
          shiftEnd: { type: 'string', example: '17:00' },
          workDays: { type: 'array', items: { type: 'string', enum: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] } },
          shiftEventPriority: { type: 'string', enum: ['all', 'critical-high', 'critical'] },
          onlyMyRepairs: { type: 'boolean' },
          onlyMyAlarms: { type: 'boolean' },
          repairsMineFirst: { type: 'boolean' },
          repairsAutoInProgress: { type: 'boolean' },
          repairsHideCompletedOlderDays: { type: 'integer', minimum: 0 },
          repairsCommentTemplate: { type: 'string' },
          repairsStartNotificationsEnabled: { type: 'boolean' },
          repairsNotifyBeforeMinutes: { type: 'integer', enum: [10, 20, 30] },
          repairsNotificationScope: { type: 'string', enum: ['all', 'mine'] },
          alarmsDefaultSort: { type: 'string', enum: ['priority', 'time', 'status'] },
          alarmsAutoRefresh: { type: 'boolean' },
          alarmsCriticalSound: { type: 'boolean' },
          alarmsCloseConfirmation: { type: 'string', enum: ['always', 'critical'] },
          alarmsTimelineExpanded: { type: 'boolean' },
        },
      },
      ProfileNotification: {
        type: 'object',
        description:
          'Событие центра уведомлений. `alarmId` и `repairId` используются клиентом для перехода к связанному объекту.',
        properties: {
          targetUrl: { type: 'string', description: 'Внутренняя ссылка на MQTT-устройство, вычисленная по сохранённому payload' },
          id: { type: 'string', format: 'uuid' },
          alarmId: { type: 'string', format: 'uuid', nullable: true },
          repairId: { type: 'string', format: 'uuid', nullable: true },
          title: { type: 'string' },
          message: { type: 'string' },
          priority: { type: 'string', enum: ['Критичная', 'Высокая', 'Средняя', 'Низкая'], nullable: true },
          notificationType: ref('NotificationType'),
          status: { type: 'string', enum: ['unread', 'read', 'archived'] },
          createdAt: { type: 'string', format: 'date-time' },
        },
        required: ['id', 'alarmId', 'repairId', 'title', 'message', 'priority', 'notificationType', 'status', 'createdAt'],
      },
      ProfileNotificationsResponse: {
        type: 'object',
        properties: {
          items: { type: 'array', items: ref('ProfileNotification') },
          unreadCount: { type: 'integer', description: 'Общий счетчик непрочитанных уведомлений пользователя без учета активных фильтров.' },
        },
        required: ['items', 'unreadCount'],
      },
      UnreadCountResponse: { type: 'object', properties: { unreadCount: { type: 'integer' } }, required: ['unreadCount'] },
      Role: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          permissions: { type: 'object', additionalProperties: true },
          usersCount: { type: 'integer' },
          color: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      RoleWriteRequest: { type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' }, permissions: { type: 'object', additionalProperties: true } }, required: ['name'] },
      AdminUser: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          fullName: { type: 'string' },
          email: { type: 'string' },
          status: { type: 'string', enum: ['active', 'inactive', 'blocked'] },
          isOnline: { type: 'boolean' },
          roleId: { type: 'string', nullable: true },
          roleName: { type: 'string', nullable: true },
          lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
          temporaryBlockReason: { type: 'string', nullable: true },
          temporaryBlockedUntil: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      UserWriteRequest: {
        type: 'object',
        properties: {
          fullName: { type: 'string' },
          email: { type: 'string' },
          roleId: { type: 'string', format: 'uuid' },
          status: { type: 'string', enum: ['active', 'inactive', 'blocked'], default: 'active' },
          password: { type: 'string', description: 'Только при создании. Если не передан, используется Dispatcher1!' },
          newPassword: { type: 'string', description: 'Только при обновлении.' },
        },
        required: ['fullName', 'email', 'roleId', 'status'],
      },
      SecuritySettings: {
        type: 'object',
        properties: {
          passwordMinLength: { type: 'integer' },
          passwordRequireUppercase: { type: 'boolean' },
          passwordRequireDigits: { type: 'boolean' },
          passwordRequireSpecial: { type: 'boolean' },
          allowedEmailDomain: { type: 'string' },
          passwordExpiresDays: { type: 'integer' },
          passwordHistoryCount: { type: 'integer' },
          twoFactorEnabled: { type: 'boolean' },
          twoFactorMethod: { type: 'string' },
          sessionIdleTimeoutMinutes: { type: 'integer' },
          maxParallelSessions: { type: 'integer' },
          blockOnSessionLimit: { type: 'boolean' },
          failedAttemptsLimit: { type: 'integer' },
          lockoutDurationMinutes: { type: 'integer' },
          ipWhitelistEnabled: { type: 'boolean' },
          allowedIpAddresses: {
            type: 'array',
            items: { type: 'string' },
            description: 'Разрешенные IP-адреса и правила: точный IP, wildcard или IPv4 CIDR.',
          },
        },
      },
      UserSession: { type: 'object', properties: { id: { type: 'string' }, user: { type: 'string' }, ip: { type: 'string' }, client: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' }, lastSeenAt: { type: 'string', format: 'date-time' } } },
      Repair: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          substation: { type: 'string' },
          equipment: { type: 'string' },
          repairType: { type: 'string' },
          date: { type: 'string', example: '22.07.2026' },
          time: { type: 'string', example: '02:00-06:00' },
          duration: { type: 'string' },
          priority: { type: 'string', enum: ['Критический', 'Высокий', 'Средний', 'Низкий'] },
          reason: { type: 'string' },
          impact: { type: 'string' },
          status: { type: 'string', enum: ['planned', 'in-progress', 'completed'] },
          executorName: { type: 'string', nullable: true },
          commentsCount: { type: 'integer' },
        },
      },
      RepairWriteRequest: { type: 'object', properties: { substation: { type: 'string' }, equipment: { type: 'string' }, repairType: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' }, priority: { type: 'string' }, reason: { type: 'string' }, impact: { type: 'string' }, status: { type: 'string' } }, required: ['substation', 'equipment', 'repairType', 'date', 'time', 'reason', 'impact'] },
      RepairComment: { type: 'object', properties: { id: { type: 'string' }, authorName: { type: 'string' }, message: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' }, timeLabel: { type: 'string' } }, required: ['id', 'authorName', 'message', 'createdAt', 'timeLabel'] },
      RepairCommentCreateRequest: { type: 'object', properties: { message: { type: 'string' } }, required: ['message'] },
      Warning: { type: 'object', properties: { id: { type: 'string' }, severity: { type: 'string', enum: ['critical', 'warning', 'info'] }, title: { type: 'string' }, time: { type: 'string' }, description: { type: 'string' }, equipment: { type: 'string' }, location: { type: 'string' }, actions: { type: 'array', items: { type: 'string' } }, active: { type: 'boolean' }, resolvedAt: { type: 'string', format: 'date-time', nullable: true } } },
      WarningUpdateRequest: { type: 'object', properties: { active: { type: 'boolean' } }, required: ['active'] },
      AlarmTimelineItem: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, time: { type: 'string' }, date: { type: 'string' }, actor: { type: 'string' }, role: { type: 'string' }, status: { type: 'string' } } },
      Alarm: { type: 'object', properties: { id: { type: 'string' }, externalKey: { type: 'string' }, title: { type: 'string' }, severity: { type: 'string' }, priority: { type: 'string' }, status: { type: 'string' }, deviceValue: { type: 'string' }, parameterLine: { type: 'string' }, description: { type: 'string' }, timeline: { type: 'array', items: ref('AlarmTimelineItem') } } },
      AlarmListResponse: { type: 'object', properties: { count: { type: 'integer' }, pages: { type: 'integer' }, items: { type: 'array', items: ref('Alarm') }, summary: { type: 'object', additionalProperties: { type: 'integer' } } } },
      AlarmCreateRequest: { type: 'object', properties: { title: { type: 'string' }, deviceValue: { type: 'string' }, parameterLine: { type: 'string' }, description: { type: 'string' } }, required: ['deviceValue', 'parameterLine', 'description'] },
      AlarmPriorityUpdateRequest: { type: 'object', properties: { priority: { type: 'string', enum: ['Критичная', 'Высокая', 'Средняя', 'Низкая'] } }, required: ['priority'] },
      AlarmPriorityUpdateResponse: { type: 'object', properties: { id: { type: 'string' }, priority: { type: 'string' } }, required: ['id', 'priority'] },
      SystemEventsResponse: { type: 'object', properties: { count: { type: 'integer' }, pages: { type: 'integer' }, items: { type: 'array', items: ref('Alarm') }, summary: { type: 'object', additionalProperties: { type: 'integer' } } } },
      Substation: { type: 'object', properties: { id: { type: 'string' }, code: { type: 'string' }, name: { type: 'string' }, voltageKv: { type: 'number' }, status: { type: 'string' } } },
      Device: { type: 'object', properties: { id: { type: 'string' }, inventoryNumber: { type: 'string' }, name: { type: 'string' }, type: { type: 'string' }, status: { type: 'string' }, substationCode: { type: 'string' }, substationName: { type: 'string' } } },
      GeoData: { type: 'object', properties: { id: { type: 'string' }, latitude: { type: 'number' }, longitude: { type: 'number' }, markerColor: { type: 'string' }, substationCode: { type: 'string', nullable: true }, substationName: { type: 'string', nullable: true }, deviceInventoryNumber: { type: 'string', nullable: true }, deviceName: { type: 'string', nullable: true } } },
      WeatherResponse: { type: 'object', properties: { location: { type: 'string' }, temperature: { type: 'integer' }, apparentTemperature: { type: 'integer' }, humidity: { type: 'integer' }, pressure: { type: 'integer' }, precipitation: { type: 'number' }, windSpeed: { type: 'number' }, description: { type: 'string' }, thunderstorm: { type: 'boolean' }, hourlyForecast: { type: 'array', items: { type: 'object', additionalProperties: true } }, week: { type: 'array', items: { type: 'object', additionalProperties: true } } } },
      AnalyticsIndustry: { type: 'string', enum: ['energy', 'water'] },
      AnalyticsTabId: { type: 'string', enum: ['overview', 'load-forecast', 'risks', 'telemetry', 'repairs', 'weather', 'warnings', 'transport'] },
      AnalyticsWidgetId: {
        type: 'string',
        enum: [
          'summary',
          'summary-current-load',
          'summary-risk',
          'summary-feeders',
          'summary-temperature',
          'load-forecast',
          'substation-load',
          'feeder-status',
          'risk-matrix',
          'risk-overall',
          'risk-critical-equipment',
          'risk-max-failure',
          'risk-incidents',
          'risk-charts',
          'risk-distribution',
          'risk-factors',
          'risk-equipment',
          'risk-recommendations',
          'incident-history',
          'repairs',
          'repairs-planned',
          'repairs-in-progress',
          'repairs-completed',
          'repairs-risk-reduction',
          'repairs-recommendations',
          'repairs-list',
          'telemetry',
          'telemetry-average-current',
          'telemetry-average-voltage',
          'telemetry-max-temperature',
          'telemetry-total-power',
          'telemetry-history',
          'telemetry-feeders',
          'telemetry-transformers',
          'telemetry-rectifiers',
          'weather',
          'warnings',
        ],
      },
      AnalyticsWidgetLayout: {
        type: 'object',
        properties: {
          width: { type: 'integer', enum: [3, 4, 6, 8, 12], description: 'Ширина блока в 12-колоночной сетке.' },
          height: { type: 'integer', enum: [2, 3, 4, 5, 6, 8], description: 'Высота блока в строках автолейаута.' },
        },
      },
      AnalyticsPageConfig: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'energy-dispatch' },
          title: { type: 'string', example: 'Диспетчерский обзор' },
          tabId: ref('AnalyticsTabId'),
          widgetIds: { type: 'array', items: ref('AnalyticsWidgetId') },
          widgetLayouts: {
            type: 'object',
            additionalProperties: ref('AnalyticsWidgetLayout'),
            description: 'Настройки ширины и высоты блоков на странице, ключом является AnalyticsWidgetId.',
          },
        },
        required: ['id', 'title', 'tabId', 'widgetIds'],
      },
      AnalyticsModuleSettings: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          industry: ref('AnalyticsIndustry'),
          visibleTabs: { type: 'array', items: ref('AnalyticsTabId') },
          pages: { type: 'array', items: ref('AnalyticsPageConfig') },
          updatedAt: { type: 'string', format: 'date-time' },
        },
        required: ['enabled', 'industry', 'visibleTabs', 'pages'],
      },
      AnalyticsAiAnalysisRecord: {
        type: 'object',
        description:
          'Последний результат ИИ-анализа. Поля summary/warnings/risks/repairs/loadForecast/telemetry/dataQuality соответствуют JSONB snapshot из statistics_ai_snapshots.',
        properties: {
          id: { type: 'string', format: 'uuid', nullable: true },
          periodStart: { type: 'string', format: 'date', nullable: true },
          periodEnd: { type: 'string', format: 'date', nullable: true },
          status: { type: 'string', enum: ['running', 'completed', 'failed', 'fallback', 'empty'], nullable: true },
          model: { type: 'string', nullable: true },
          triggerType: { type: 'string', enum: ['manual', 'scheduled'], nullable: true },
          summary: { type: 'object', additionalProperties: true },
          warnings: { type: 'object', additionalProperties: true },
          risks: { type: 'object', additionalProperties: true },
          repairs: { type: 'object', additionalProperties: true },
          loadForecast: { type: 'object', additionalProperties: true },
          telemetry: { type: 'object', additionalProperties: true },
          dataQuality: { type: 'array', items: { type: 'object', additionalProperties: true } },
          createdAt: { type: 'string', format: 'date-time', nullable: true },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      AnalyticsAiAnalysisErrorResponse: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          analysis: {
            nullable: true,
            oneOf: [ref('AnalyticsAiAnalysisRecord')],
          },
        },
        required: ['message'],
      },
      ConfigurationSection: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, payload: { type: 'object', additionalProperties: true }, completionStatus: { type: 'string', enum: ['draft', 'in-progress', 'ready'] }, sortOrder: { type: 'integer' }, updatedAt: { type: 'string', format: 'date-time' }, updatedBy: { type: 'string', nullable: true } } },
      ConfigurationSaveRequest: { type: 'object', properties: { sections: { type: 'array', items: ref('ConfigurationSection') } }, required: ['sections'] },
      ReserveCategory: {
        type: 'object',
        properties: {
          id: { type: 'string', enum: ['configuration', 'assets', 'operations', 'analytics', 'security', 'audit', 'client-state'] },
          label: { type: 'string' },
          description: { type: 'string' },
          tables: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'label', 'description', 'tables'],
      },
      ReservePreset: {
        type: 'object',
        properties: {
          id: { type: 'string', enum: ['basic', 'operations', 'analytics', 'security', 'full', 'custom'] },
          label: { type: 'string' },
          description: { type: 'string' },
          categoryIds: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'label', 'description', 'categoryIds'],
      },
      ReserveManifestItem: {
        type: 'object',
        properties: {
          categoryId: { type: 'string', nullable: true },
          categoryLabel: { type: 'string', nullable: true },
          name: { type: 'string' },
          rows: { type: 'integer' },
        },
        required: ['name', 'rows'],
      },
      ReserveInfo: {
        type: 'object',
        properties: {
          categoryIds: { type: 'array', items: { type: 'string' } },
          categoryLabels: { type: 'array', items: { type: 'string' } },
          createdAt: { type: 'string', format: 'date-time', nullable: true },
          createdAtLabel: { type: 'string' },
          directory: { type: 'string', description: 'Поддиректория внутри reserves, соответствующая типу резервирования.' },
          fileName: { type: 'string' },
          manifest: { type: 'array', items: ref('ReserveManifestItem') },
          presetId: { type: 'string', nullable: true },
          relativePath: { type: 'string', description: 'Относительный путь файла внутри директории reserves.' },
          sizeBytes: { type: 'integer' },
        },
        required: ['createdAt', 'createdAtLabel', 'fileName', 'manifest', 'sizeBytes'],
      },
      ReserveOptionsResponse: {
        type: 'object',
        properties: {
          categories: { type: 'array', items: ref('ReserveCategory') },
          presets: { type: 'array', items: ref('ReservePreset') },
        },
        required: ['categories', 'presets'],
      },
      ReserveStatusResponse: {
        allOf: [
          ref('ReserveOptionsResponse'),
          {
            type: 'object',
            properties: {
              latest: { nullable: true, oneOf: [ref('ReserveInfo')] },
              path: { type: 'string' },
              retention: { type: 'string' },
              schedule: { type: 'string' },
            },
            required: ['latest', 'path', 'retention', 'schedule'],
          },
        ],
      },
      ReserveCreateRequest: {
        type: 'object',
        properties: {
          categoryIds: { type: 'array', items: { type: 'string' } },
          clientPayload: { type: 'object', additionalProperties: true, nullable: true },
          presetId: { type: 'string' },
        },
      },
      ReserveVerifyResponse: {
        type: 'object',
        properties: {
          checkedAt: { type: 'string', format: 'date-time' },
          fileName: { type: 'string' },
          manifest: { type: 'array', items: ref('ReserveManifestItem') },
          message: { type: 'string' },
          ok: { type: 'boolean' },
        },
        required: ['checkedAt', 'fileName', 'manifest', 'message', 'ok'],
      },
      ReserveApplyResponse: {
        type: 'object',
        properties: {
          appliedAt: { type: 'string', format: 'date-time' },
          fileName: { type: 'string' },
          manifest: { type: 'array', items: ref('ReserveManifestItem') },
          message: { type: 'string' },
          ok: { type: 'boolean' },
          relativePath: { type: 'string' },
          restoredTables: { type: 'array', items: { type: 'string' } },
        },
        required: ['appliedAt', 'fileName', 'manifest', 'message', 'ok', 'relativePath', 'restoredTables'],
      },
      LogItem: { type: 'object', properties: { id: { type: 'string' }, auditId: { type: 'integer', nullable: true }, entityType: { type: 'string' }, entityId: { type: 'string', nullable: true }, event: { type: 'string' }, message: { type: 'string' }, object: { type: 'string' }, ipAddress: { type: 'string' }, status: { type: 'string' }, severity: { type: 'string' }, scope: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' }, user: { type: 'string' }, userName: { type: 'string', nullable: true }, userEmail: { type: 'string', nullable: true } } },
      LogsResponse: { type: 'object', properties: { count: { type: 'integer' }, pages: { type: 'integer' }, items: { type: 'array', items: ref('LogItem') } } },
    },
  },
}

export function registerOpenApi(app: Express) {
  app.get('/api/docs/openapi.json', (_req, res) => {
    res.json(openApiDocument)
  })

  app.get('/api/docs', (_req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ASCM Brest API Docs</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>
      window.ui = SwaggerUIBundle({
        url: '/api/docs/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true
      })
    </script>
  </body>
</html>`)
  })
}
