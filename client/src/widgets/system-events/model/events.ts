export type EventSeverity = 'Авария' | 'Связь' | 'Аутентификация'
export type EventStatus = 'Активна' | 'Закрыта'

export type SystemEvent = {
  id: string
  time: string
  date: string
  severity: EventSeverity
  title: string
  accent: 'red' | 'green'
  deviceLabel?: string
  deviceValue?: string
  parameterLine?: string
  description: string
  status: EventStatus
  acknowledgement?: string
  userLine?: string
  workplaceLine?: string
  actions?: string[]
}

export const systemEvents: SystemEvent[] = [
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
    deviceValue: 'ПС-05',
    parameterLine: 'Параметр: Температура трансформатора 95°C (порог: 85°C)',
    description: 'Превышение температурного порога',
    status: 'Активна',
    acknowledgement: 'Не подтверждена',
    actions: ['Перейти к устройству', 'Подтвердить', 'Закрыть'],
  },
  {
    id: 'link-restored',
    time: '04:45:00',
    date: '27.02.2026',
    severity: 'Связь',
    title: 'ВОССТАНОВЛЕНИЕ СВЯЗИ С УСТРОЙСТВОМ',
    accent: 'green',
    deviceLabel: 'Устройство:',
    deviceValue: 'ПС-07',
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
    deviceValue: 'ПС-07',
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
    deviceValue: 'ПС-03',
    parameterLine: 'Параметр: Напряжение',
    description: 'Параметры вернулись в норму',
    status: 'Закрыта',
  },
  {
    id: 'voltage-spike',
    time: '02:15:00',
    date: '27.02.2026',
    severity: 'Авария',
    title: 'НОВАЯ АВАРИЯ',
    accent: 'red',
    deviceLabel: 'Устройство:',
    deviceValue: 'ПС-03',
    parameterLine: 'Параметр: Напряжение 240В (порог: 220В ±10%)',
    description: 'Кратковременное превышение напряжения',
    status: 'Закрыта',
  },
]
