export type EventSeverity = 'Авария' | 'Связь' | 'Аутентификация'
export type EventStatus = 'Активна' | 'Закрыта' | 'Принята'

export type AlarmTimelineItem = {
  id: string
  title: string
  description: string
  time: string
  date: string
  actor: string
  role: string
  status: 'created' | 'confirmed' | 'assigned' | 'closed' | 'priority_changed' | 'request_created' | 'repair_planned' | 'device_action'
}

export type SystemEvent = {
  id: string
  time: string
  date: string
  occurredAt?: string
  lastActionAt?: string
  lastActionDate?: string
  lastActionTime?: string
  severity: EventSeverity
  title: string
  accent: 'blue' | 'green' | 'red' | 'yellow'
  priority?: 'Критичная' | 'Высокая' | 'Средняя' | 'Низкая'
  deviceId?: string | null
  serviceRequestId?: string | null
  repairId?: string | null
  processStatus?: 'new' | 'request_created' | 'repair_planned' | 'closed' | string
  deviceLabel?: string
  deviceValue?: string
  parameterLine?: string
  description: string
  status: EventStatus
  acknowledgement?: string
  userLine?: string
  workplaceLine?: string
  actions?: string[]
  timeline?: AlarmTimelineItem[]
}

export const systemEvents: SystemEvent[] = [
  {
    id: 'alarm-confirmed',
    time: '09:45:00',
    date: '27.02.2026',
    severity: 'Авария',
    title: 'АВАРИЯ ПОДТВЕРЖДЕНА ДИСПЕТЧЕРОМ',
    accent: 'blue',
    deviceLabel: 'Устройство:',
    deviceValue: 'ТП №5',
    description: 'Диспетчер взял аварию в работу',
    status: 'Принята',
    userLine: 'Пользователь: Иванов А.П.',
    timeline: [
      {
        id: 'alarm-confirmed-created',
        title: 'Авария создана',
        description: 'Зафиксировано превышение температурного порога трансформатора.',
        time: '07:50:00',
        date: '27.02.2026',
        actor: 'АСЦМ',
        role: 'Система мониторинга',
        status: 'created',
      },
      {
        id: 'alarm-confirmed-confirmed',
        title: 'Подтверждена диспетчером',
        description: 'Диспетчер проверил параметры и подтвердил аварийное состояние.',
        time: '09:45:00',
        date: '27.02.2026',
        actor: 'Иванов А.П.',
        role: 'Диспетчер',
        status: 'confirmed',
      },
      {
        id: 'alarm-confirmed-assigned',
        title: 'Взята в работу',
        description: 'Авария передана в обработку ответственной смене.',
        time: '09:46:12',
        date: '27.02.2026',
        actor: 'Иванов А.П.',
        role: 'Диспетчер',
        status: 'assigned',
      },
    ],
  },
  {
    id: 'connection-timeout',
    time: '09:00:00',
    date: '27.02.2026',
    severity: 'Связь',
    title: 'ТАЙМАУТ СОЕДИНЕНИЯ',
    accent: 'yellow',
    deviceLabel: 'Устройство:',
    deviceValue: 'ТП №7',
    description: 'Устройство отвечает с задержкой',
    status: 'Активна',
  },
  {
    id: 'auth-login',
    time: '08:00:00',
    date: '27.02.2026',
    severity: 'Аутентификация',
    title: 'УСПЕШНЫЙ ВХОД В СИСТЕМУ',
    accent: 'green',
    description: '',
    status: 'Закрыта',
    userLine: 'Пользователь: Иванов А.П.',
    workplaceLine: 'Рабочее место: Рабочая станция 3',
  },
  {
    id: 'new-critical-alarm',
    time: '07:50:00',
    date: '27.02.2026',
    severity: 'Авария',
    title: 'НОВАЯ АВАРИЯ',
    accent: 'red',
    deviceLabel: 'Устройство:',
    deviceValue: 'ТП №5',
    parameterLine: 'Параметр: Температура трансформатора 95°C (порог: 85°C)',
    description: 'Превышение температурного порога',
    status: 'Активна',
    acknowledgement: 'Не подтверждена',
    actions: ['Перейти к устройству', 'Подтвердить', 'Закрыть'],
    timeline: [
      {
        id: 'new-critical-alarm-created',
        title: 'Авария создана',
        description: 'Температура трансформатора достигла 95°C при пороге 85°C.',
        time: '07:50:00',
        date: '27.02.2026',
        actor: 'АСЦМ',
        role: 'Система мониторинга',
        status: 'created',
      },
    ],
  },
  {
    id: 'auth-exit',
    time: '07:15:00',
    date: '27.02.2026',
    severity: 'Аутентификация',
    title: 'ВЫХОД ИЗ СИСТЕМЫ',
    accent: 'green',
    description: '',
    status: 'Закрыта',
    userLine: 'Пользователь: Петров И.С.',
    workplaceLine: 'Рабочее место: Рабочая станция 1',
  },
  {
    id: 'device-temp',
    time: '06:50:00',
    date: '27.02.2026',
    severity: 'Авария',
    title: 'НОВАЯ АВАРИЯ',
    accent: 'red',
    deviceLabel: 'Устройство:',
    deviceValue: 'ТП №5',
    parameterLine: 'Параметр: Температура трансформатора 95°C (порог: 85°C)',
    description: 'Превышение температурного порога',
    status: 'Активна',
    acknowledgement: 'Не подтверждена',
    actions: ['Перейти к устройству', 'Подтвердить', 'Закрыть'],
    timeline: [
      {
        id: 'device-temp-created',
        title: 'Авария создана',
        description: 'Зафиксировано превышение температурного порога на ТП №5.',
        time: '06:50:00',
        date: '27.02.2026',
        actor: 'АСЦМ',
        role: 'Система мониторинга',
        status: 'created',
      },
    ],
  },
  {
    id: 'link-restored',
    time: '04:45:00',
    date: '27.02.2026',
    severity: 'Связь',
    title: 'ВОССТАНОВЛЕНИЕ СВЯЗИ С УСТРОЙСТВОМ',
    accent: 'green',
    deviceLabel: 'Устройство:',
    deviceValue: 'ТП №7',
    parameterLine: 'Длительность простоя: 15 мин',
    description: 'Связь восстановлена после перерыва',
    status: 'Закрыта',
  },
  {
    id: 'link-lost',
    time: '04:30:00',
    date: '27.02.2026',
    severity: 'Связь',
    title: 'ПОТЕРЯ СВЯЗИ С УСТРОЙСТВОМ',
    accent: 'red',
    deviceLabel: 'Устройство:',
    deviceValue: 'ТП №7',
    description: 'Устройство не отвечает на запросы',
    status: 'Активна',
  },
  {
    id: 'voltage-cleared',
    time: '02:20:00',
    date: '27.02.2026',
    severity: 'Авария',
    title: 'АВАРИЯ ЗАКРЫТА АВТОМАТИЧЕСКИ',
    accent: 'green',
    deviceLabel: 'Устройство:',
    deviceValue: 'ТП №3',
    parameterLine: 'Параметр: Напряжение',
    description: 'Параметры вернулись в норму',
    status: 'Закрыта',
    timeline: [
      {
        id: 'voltage-cleared-created',
        title: 'Авария создана',
        description: 'Напряжение вышло за допустимый диапазон.',
        time: '02:15:00',
        date: '27.02.2026',
        actor: 'АСЦМ',
        role: 'Система мониторинга',
        status: 'created',
      },
      {
        id: 'voltage-cleared-closed',
        title: 'Закрыта автоматически',
        description: 'Параметры вернулись в норму без вмешательства диспетчера.',
        time: '02:20:00',
        date: '27.02.2026',
        actor: 'АСЦМ',
        role: 'Система мониторинга',
        status: 'closed',
      },
    ],
  },
  {
    id: 'voltage-spike',
    time: '02:15:00',
    date: '27.02.2026',
    severity: 'Авария',
    title: 'НОВАЯ АВАРИЯ',
    accent: 'red',
    deviceLabel: 'Устройство:',
    deviceValue: 'ТП №3',
    parameterLine: 'Параметр: Напряжение 240В (порог: 220В ±10%)',
    description: 'Кратковременное превышение напряжения',
    status: 'Закрыта',
    timeline: [
      {
        id: 'voltage-spike-created',
        title: 'Авария создана',
        description: 'Напряжение достигло 240В при допустимом диапазоне 220В ±10%.',
        time: '02:15:00',
        date: '27.02.2026',
        actor: 'АСЦМ',
        role: 'Система мониторинга',
        status: 'created',
      },
      {
        id: 'voltage-spike-closed',
        title: 'Закрыта автоматически',
        description: 'Кратковременное превышение завершилось, параметры стабилизировались.',
        time: '02:20:00',
        date: '27.02.2026',
        actor: 'АСЦМ',
        role: 'Система мониторинга',
        status: 'closed',
      },
    ],
  },
]
