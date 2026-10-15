export type ServiceRequestStatus =
  | 'new'
  | 'accepted'
  | 'in_progress'
  | 'paused'
  | 'completed'
  | 'cancelled'

export type ServiceRequestPriority = 'critical' | 'urgent' | 'normal'
export type ServiceRequestResource = 'traction_power' | 'equipment'

export type ServiceRequestMaterial = {
  id: string
  kind: 'photo' | 'video'
  label: string
  duration?: string
  locationTone?: 'green' | 'orange'
}

export type ServiceRequestDocument = {
  id: string
  format: 'PDF' | 'JPG'
  title: string
}

export type ServiceRequestHistoryItem = {
  id: string
  title: string
  meta: string
}

export type ServiceRequestChecklistItem = {
  id: string
  label: string
  required?: boolean
  checked: boolean
}

export type ServiceRequestAct = {
  signedBy?: string
  signedAt?: string
  controlResult: 'passed' | 'violation' | 'pending'
  violationDescription?: string
}

export type ServiceRequest = {
  id: string
  number: string
  title: string
  subscriber: string
  account: string
  address: string
  phone: string
  resource: ServiceRequestResource
  status: ServiceRequestStatus
  priority: ServiceRequestPriority
  alarmId?: string | null
  deviceId?: string | null
  repairId?: string | null
  dueLabel: string
  isOverdue?: boolean
  requiresAttention?: boolean
  position: [number, number] | null
  executor: string
  pauseReason?: string
  materials: ServiceRequestMaterial[]
  documents: ServiceRequestDocument[]
  history: ServiceRequestHistoryItem[]
  checklist: ServiceRequestChecklistItem[]
  act: ServiceRequestAct
}

export const requestStatusLabels: Record<ServiceRequestStatus, string> = {
  new: 'Новая',
  accepted: 'Принята',
  in_progress: 'В работе',
  paused: 'Пауза',
  completed: 'Завершена',
  cancelled: 'Отменена',
}

export const requestPriorityLabels: Record<ServiceRequestPriority, string> = {
  critical: 'Критическая',
  urgent: 'Срочная',
  normal: 'Плановая',
}

export const requestResourceLabels: Record<ServiceRequestResource, string> = {
  equipment: 'Оборудование',
  traction_power: 'Тяговая сеть',
}

export const serviceRequests: ServiceRequest[] = [
  {
    id: 'req-28451',
    number: 'ЗН-28451',
    title: 'Осмотр масляного выключателя МВ 1',
    subscriber: 'ТП №1',
    account: 'Ячейка МВ 1',
    address: 'Тяговая подстанция №1',
    phone: '',
    resource: 'equipment',
    status: 'completed',
    priority: 'critical',
    dueLabel: '15 авг.',
    requiresAttention: true,
    position: [53.838, 27.401],
    executor: 'Андрей Ковалёв',
    materials: [
      { id: 'm-1', kind: 'photo', label: 'Общий вид ячейки МВ 1', locationTone: 'green' },
      { id: 'm-2', kind: 'photo', label: 'Привод выключателя', locationTone: 'green' },
      { id: 'm-3', kind: 'photo', label: 'Показания температуры контактов', locationTone: 'green' },
      { id: 'm-4', kind: 'video', label: 'Проверка включения/отключения', duration: '5с', locationTone: 'green' },
    ],
    documents: [
      { id: 'd-1', format: 'PDF', title: 'Акт осмотра МВ 1' },
      { id: 'd-2', format: 'JPG', title: 'Фото контактной группы' },
    ],
    history: [
      { id: 'h-1', title: 'Акт подписан, осмотр завершён', meta: 'Только что · Андрей Ковалёв' },
      { id: 'h-2', title: 'Заявка принята в работу', meta: '15 авг, 09:20 · Андрей Ковалёв' },
      { id: 'h-3', title: 'Назначен исполнитель', meta: '14 авг, 16:42 · Диспетчер' },
    ],
    checklist: [
      { id: 'c-1', label: 'Проверить целостность пломб', required: true, checked: true },
      { id: 'c-2', label: 'Проверить состояние контактов', required: true, checked: true },
      { id: 'c-3', label: 'Зафиксировать температуру и ток', required: true, checked: true },
      { id: 'c-4', label: 'Проверить привод выключателя', checked: true },
    ],
    act: {
      signedBy: 'Никитос',
      signedAt: '16.08.2026, 15:45:04',
      controlResult: 'violation',
      violationDescription: 'Повышенный нагрев контактной группы',
    },
  },
  {
    id: 'req-28456',
    number: 'ЗН-28456',
    title: 'Проверка МВ КВ 2 после срабатывания защиты',
    subscriber: 'ТП №3',
    account: 'Ячейка МВ КВ 2',
    address: 'Тяговая подстанция №3',
    phone: '',
    resource: 'equipment',
    status: 'paused',
    priority: 'urgent',
    dueLabel: 'Просрочено',
    isOverdue: true,
    requiresAttention: true,
    position: [53.874, 27.483],
    executor: 'Олег Романов',
    pauseReason: 'Ожидается допуск к ячейке катодного выпрямителя',
    materials: [],
    documents: [{ id: 'd-3', format: 'PDF', title: 'Журнал срабатывания защиты' }],
    history: [
      { id: 'h-4', title: 'Работа поставлена на паузу', meta: '16 авг, 11:35 · Олег Романов' },
      { id: 'h-5', title: 'Исполнитель выехал на объект', meta: '16 авг, 10:10 · Диспетчер' },
    ],
    checklist: [
      { id: 'c-5', label: 'Проверить цепи управления МВ КВ', required: true, checked: true },
      { id: 'c-6', label: 'Осмотреть контакты и привод', required: true, checked: false },
      { id: 'c-7', label: 'Зафиксировать результат проверки', required: true, checked: false },
    ],
    act: { controlResult: 'pending' },
  },
  {
    id: 'req-28417',
    number: 'ЗН-28417',
    title: 'Повторный осмотр линейного выключателя ЛВ 4',
    subscriber: 'ТП №8',
    account: 'Фидер ЛВ 4',
    address: 'Тяговая подстанция №8',
    phone: '',
    resource: 'traction_power',
    status: 'paused',
    priority: 'normal',
    dueLabel: '16 авг.',
    position: [53.964, 27.688],
    executor: 'Андрей Ковалёв',
    pauseReason: 'Ожидается отключение линии +600В',
    materials: [],
    documents: [{ id: 'd-4', format: 'PDF', title: 'Акт предыдущего осмотра' }],
    history: [
      { id: 'h-6', title: 'Работа на паузе', meta: 'Сегодня, 12:45 · Андрей Ковалёв' },
      { id: 'h-7', title: 'Заявка принята в работу', meta: '15 авг, 13:12 · Диспетчер' },
    ],
    checklist: [
      { id: 'c-8', label: 'Проверить целостность пломб', required: true, checked: true },
      { id: 'c-9', label: 'Проверить состояние дугогасительной камеры', required: true, checked: true },
      { id: 'c-10', label: 'Зафиксировать состояние фидера', required: true, checked: true },
      { id: 'c-11', label: 'Проверить готовность резервного выключателя', checked: false },
    ],
    act: { controlResult: 'pending' },
  },
  {
    id: 'req-28392',
    number: 'ЗН-28392',
    title: 'Диагностика трансформатора А 2',
    subscriber: 'ТП №6',
    account: 'Агрегат А 2',
    address: 'Тяговая подстанция №6',
    phone: '',
    resource: 'equipment',
    status: 'in_progress',
    priority: 'urgent',
    dueLabel: 'Сегодня',
    position: [53.928, 27.606],
    executor: 'Мария Петренко',
    materials: [
      { id: 'm-7', kind: 'photo', label: 'Клеммная коробка трансформатора', locationTone: 'green' },
      { id: 'm-8', kind: 'photo', label: 'Паспортная табличка А 2', locationTone: 'green' },
    ],
    documents: [{ id: 'd-5', format: 'PDF', title: 'Наряд на диагностику А 2' }],
    history: [
      { id: 'h-8', title: 'Осмотр начат', meta: 'Сегодня, 13:05 · Мария Петренко' },
      { id: 'h-9', title: 'Назначен исполнитель', meta: 'Сегодня, 12:30 · Диспетчер' },
    ],
    checklist: [
      { id: 'c-12', label: 'Проверить температуру обмоток', required: true, checked: true },
      { id: 'c-13', label: 'Проверить ток нагрузки', required: true, checked: false },
      { id: 'c-14', label: 'Зафиксировать показания напряжения', required: true, checked: false },
    ],
    act: { controlResult: 'pending' },
  },
]

export const serviceRequestSummary = {
  total: serviceRequests.length,
  completed: serviceRequests.filter((request) => request.status === 'completed').length,
  inWork: serviceRequests.filter((request) => ['accepted', 'in_progress', 'paused'].includes(request.status)).length,
  urgent: serviceRequests.filter((request) => request.priority === 'urgent' || request.priority === 'critical').length,
  attention: serviceRequests.filter((request) => request.requiresAttention || request.isOverdue).length,
}

export const requestStatusFilters: Array<{ id: 'all' | ServiceRequestStatus; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'new', label: 'Новые' },
  { id: 'accepted', label: 'Принятые' },
  { id: 'in_progress', label: 'В работе' },
  { id: 'paused', label: 'Пауза' },
  { id: 'completed', label: 'Завершена' },
]

export const requestResourceFilters: Array<{ id: 'all' | ServiceRequestResource; label: string }> = [
  { id: 'all', label: 'Любой' },
  { id: 'equipment', label: requestResourceLabels.equipment },
  { id: 'traction_power', label: requestResourceLabels.traction_power },
]

export function getServiceRequestCompletion() {
  return Math.round((serviceRequestSummary.completed / serviceRequestSummary.total) * 100)
}

export function getCompletedChecklistCount(request: ServiceRequest) {
  return request.checklist.filter((item) => item.checked).length
}

export function filterServiceRequests(
  requests: ServiceRequest[],
  query: string,
  status: 'all' | ServiceRequestStatus,
  resource: 'all' | ServiceRequestResource,
) {
  const normalizedQuery = query.trim().toLowerCase()

  return requests.filter((request) => {
    const matchesQuery =
      normalizedQuery.length === 0 ||
      [request.number, request.title, request.subscriber, request.address, request.account]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    const matchesStatus = status === 'all' || request.status === status
    const matchesResource = resource === 'all' || request.resource === resource

    return matchesQuery && matchesStatus && matchesResource
  })
}
