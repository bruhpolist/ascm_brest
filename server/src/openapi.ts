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
    { name: 'Statistics', description: 'Погода и аналитические данные для раздела статистики' },
    { name: 'Configuration', description: 'Необходимые данные для интеграции' },
    { name: 'Logs', description: 'Журналы авторизации и аудита. Требуется роль Администратор' },
  ],
  paths: {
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
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 30, default: 10 } },
        ],
        responses: { 200: json(ref('ProfileNotificationsResponse')), 401: json(ref('ErrorResponse')) },
      },
    },
    '/api/profile/notifications/read': {
      post: {
        tags: ['Profile'],
        summary: 'Отметить уведомления текущего пользователя прочитанными',
        security: [{ cookieAuth: [] }],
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
      NotificationSettings: {
        type: 'object',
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
        properties: {
          id: { type: 'string' },
          alarmId: { type: 'string', nullable: true },
          repairId: { type: 'string', nullable: true },
          title: { type: 'string' },
          message: { type: 'string' },
          priority: { type: 'string', nullable: true },
          notificationType: { type: 'string' },
          status: { type: 'string', enum: ['unread', 'read'] },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      ProfileNotificationsResponse: {
        type: 'object',
        properties: {
          items: { type: 'array', items: ref('ProfileNotification') },
          unreadCount: { type: 'integer' },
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
      ConfigurationSection: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, payload: { type: 'object', additionalProperties: true }, completionStatus: { type: 'string', enum: ['draft', 'in-progress', 'ready'] }, sortOrder: { type: 'integer' }, updatedAt: { type: 'string', format: 'date-time' }, updatedBy: { type: 'string', nullable: true } } },
      ConfigurationSaveRequest: { type: 'object', properties: { sections: { type: 'array', items: ref('ConfigurationSection') } }, required: ['sections'] },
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
