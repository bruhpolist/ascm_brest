import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  BadgeCheck,
  Camera,
  Check,
  ClipboardCheck,
  FileDown,
  FileText,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  X,
} from 'lucide-react'
import { PageContainer } from '../../../shared/ui/page-container'
import { Modal } from '../../../shared/ui/modal'
import { CustomSelect, type CustomSelectOption } from '../../../shared/ui/custom-select'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { users } from '../../../widgets/users-table/model/users'
import {
  filterServiceRequests,
  getCompletedChecklistCount,
  requestPriorityLabels,
  requestResourceFilters,
  requestResourceLabels,
  requestStatusFilters,
  requestStatusLabels,
  serviceRequests,
  type ServiceRequest,
  type ServiceRequestPriority,
  type ServiceRequestResource,
  type ServiceRequestStatus,
} from '../../../entities/service-request/model/service-requests'

type RequestsTab = 'info' | 'inspection' | 'act'

const priorityToneClass = {
  critical: 'request-chip--danger',
  urgent: 'request-chip--warning',
  normal: 'request-chip--neutral',
} as const

const statusToneClass = {
  new: 'request-chip--blue',
  accepted: 'request-chip--blue',
  in_progress: 'request-chip--blue',
  paused: 'request-chip--purple',
  completed: 'request-chip--green',
  cancelled: 'request-chip--neutral',
} as const

const requestExecutors = users.filter((user) => (
  user.accountStatus === 'active' && ['Инженер', 'Диспетчер'].includes(user.role)
))

const requestPriorityOptions: Array<CustomSelectOption<ServiceRequestPriority>> = [
  { label: requestPriorityLabels.normal, value: 'normal' },
  { label: requestPriorityLabels.urgent, value: 'urgent' },
  { label: requestPriorityLabels.critical, value: 'critical' },
]

export function RequestsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [requests, setRequests] = useState<ServiceRequest[]>(serviceRequests)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ServiceRequestStatus>('all')
  const [resourceFilter, setResourceFilter] = useState<'all' | ServiceRequestResource>('all')
  const [selectedRequestId, setSelectedRequestId] = useState(searchParams.get('requestId') ?? serviceRequests[0].id)
  const [activeTab, setActiveTab] = useState<RequestsTab>('info')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false)
  const [isSyncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState('')

  const loadRequests = useCallback(() => {
    setSyncing(true)
    setSyncError('')

    return apiFetch<ServiceRequest[]>('/service-requests')
      .then((items) => {
        if (items.length === 0) {
          setRequests(serviceRequests)
          return
        }
        setRequests(items)
        const requestedId = searchParams.get('requestId')
        setSelectedRequestId((currentId) => {
          if (requestedId && items.some((request) => request.id === requestedId)) return requestedId
          if (items.some((request) => request.id === currentId)) return currentId
          return items[0].id
        })
      })
      .catch((requestError) => {
        setSyncError(requestError instanceof Error ? requestError.message : 'Не удалось синхронизировать заявки')
      })
      .finally(() => setSyncing(false))
  }, [searchParams])

  useEffect(() => {
    void loadRequests()
  }, [loadRequests])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'service-requests:changed' || event.type === 'repairs:changed' || event.type === 'alarms:changed') {
      void loadRequests()
    }
  }), [loadRequests])

  const filteredRequests = useMemo(
    () => filterServiceRequests(requests, query, statusFilter, resourceFilter),
    [query, requests, resourceFilter, statusFilter],
  )
  const selectedRequest = requests.find((request) => request.id === selectedRequestId) ?? requests[0]
  const summary = useMemo(() => getRequestsSummary(requests), [requests])

  const selectRequest = (request: ServiceRequest) => {
    setSelectedRequestId(request.id)
    setSearchParams({ requestId: request.id })
    setActiveTab('info')
  }

  const createRequest = async (request: ServiceRequest) => {
    const createdRequest = await apiFetch<ServiceRequest>('/service-requests', {
      method: 'POST',
      json: {
        account: request.account,
        address: request.address,
        phone: request.phone,
        priority: request.priority,
        resource: request.resource,
        subscriber: request.subscriber,
        title: request.title,
      },
    })
    setRequests((currentRequests) => [createdRequest, ...currentRequests])
    setSelectedRequestId(createdRequest.id)
    setSearchParams({ requestId: createdRequest.id })
    setStatusFilter('all')
    setResourceFilter('all')
    setQuery('')
    setActiveTab('info')
    setIsCreateModalOpen(false)
  }

  const updateRequest = (requestId: string, updater: (request: ServiceRequest) => ServiceRequest) => {
    setRequests((currentRequests) => currentRequests.map((request) => (
      request.id === requestId ? updater(request) : request
    )))
  }

  const appendHistory = (request: ServiceRequest, title: string, actor = 'Диспетчер') => ({
    ...request,
    history: [
      {
        id: `h-${request.id}-${Date.now()}`,
        title,
        meta: `Только что · ${actor}`,
      },
      ...request.history,
    ],
  })

  const assignExecutor = (executor: string) => {
    updateRequest(selectedRequest.id, (request) => appendHistory({
      ...request,
      executor,
      status: request.status === 'new' ? 'accepted' : request.status,
    }, `Назначен исполнитель: ${executor}`))
    setIsAssignModalOpen(false)
  }

  const toggleChecklistItem = (itemId: string) => {
    updateRequest(selectedRequest.id, (request) => ({
      ...request,
      checklist: request.checklist.map((item) => (
        item.id === itemId ? { ...item, checked: !item.checked } : item
      )),
    }))
  }

  const changeStatus = (status: ServiceRequestStatus, title: string) => {
    updateRequest(selectedRequest.id, (request) => appendHistory({
      ...request,
      status,
      pauseReason: status === 'in_progress' ? undefined : request.pauseReason,
    }, title, request.executor === 'Не назначен' ? 'Диспетчер' : request.executor))
  }

  const setControlResult = (controlResult: ServiceRequest['act']['controlResult']) => {
    updateRequest(selectedRequest.id, (request) => ({
      ...request,
      act: {
        ...request.act,
        controlResult,
        violationDescription:
          controlResult === 'violation'
            ? request.act.violationDescription ?? 'Требуется устранить выявленное нарушение'
            : undefined,
      },
    }))
  }

  const generateActPdf = () => {
    updateRequest(selectedRequest.id, (request) => {
      const hasActDocument = request.documents.some((document) => document.title === `Акт осмотра ${request.number}`)

      return appendHistory({
        ...request,
        documents: hasActDocument
          ? request.documents
          : [...request.documents, { id: `d-act-${request.id}`, format: 'PDF', title: `Акт осмотра ${request.number}` }],
      }, 'Сформирован PDF акта', request.executor === 'Не назначен' ? 'Диспетчер' : request.executor)
    })
  }

  const signAct = () => {
    updateRequest(selectedRequest.id, (request) => appendHistory({
      ...request,
      status: 'completed',
      dueLabel: 'Завершена',
      act: {
        ...request.act,
        signedBy: request.executor === 'Не назначен' ? 'Диспетчер' : request.executor,
        signedAt: new Intl.DateTimeFormat('ru-RU', {
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }).format(new Date()).replace(',', ','),
      },
    }, 'Акт подписан, осмотр завершён', request.executor === 'Не назначен' ? 'Диспетчер' : request.executor))
  }

  return (
    <PageContainer className="requests-desk">
      <header className="requests-desk__header">
        <div>
          <h1>Заявки</h1>
          <p>Работа с осмотрами, предписаниями и актами по тяговым подстанциям</p>
        </div>
        <div className="requests-desk__actions">
          <span className="request-sync request-sync--compact">
            <RefreshCw size={14} />
            {isSyncing ? 'Синхронизация' : syncError ? 'Локальные данные' : 'Синхронизировано'}
          </span>
          <button className="requests-create-button" onClick={() => setIsCreateModalOpen(true)} type="button">
            <Plus size={18} />
            Добавить заявку
          </button>
        </div>
      </header>

      <SummaryStrip summary={summary} />
      {syncError ? <div className="alarms-page__error">{syncError}</div> : null}

      <section className="requests-desk__filters" aria-label="Фильтры заявок">
        <div className="requests-search">
          <Search size={18} />
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Номер, адрес, абонент или лицевой счёт"
            type="search"
            value={query}
          />
        </div>
        <FilterGroup
          options={requestStatusFilters}
          value={statusFilter}
          onChange={(value) => setStatusFilter(value as 'all' | ServiceRequestStatus)}
        />
        <FilterGroup
          options={requestResourceFilters}
          value={resourceFilter}
          onChange={(value) => setResourceFilter(value as 'all' | ServiceRequestResource)}
        />
      </section>

      <div className="requests-desk__body">
        <section className="requests-table-card">
          <div className="requests-table-card__head">
            <strong>Реестр заявок</strong>
            <span>{filteredRequests.length} из {requests.length}</span>
          </div>
          <div className="requests-table-wrap">
            <table className="requests-table">
              <thead>
                <tr>
                  <th>Заявка</th>
                  <th>Объект</th>
                  <th>Ресурс</th>
                  <th>Статус</th>
                  <th>Приоритет</th>
                  <th>Срок</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((request) => (
                  <tr
                    className={request.id === selectedRequest.id ? 'is-selected' : ''}
                    key={request.id}
                    onClick={() => selectRequest(request)}
                  >
                    <td>
                      <strong>{request.number}</strong>
                      <span>{request.title}</span>
                    </td>
                    <td>
                      <strong>{request.subscriber}</strong>
                      <span>{request.address}</span>
                    </td>
                    <td>{requestResourceLabels[request.resource]}</td>
                    <td>
                      <span className={`request-chip ${statusToneClass[request.status]}`}>
                        {requestStatusLabels[request.status]}
                      </span>
                    </td>
                    <td>
                      <span className={`request-chip ${priorityToneClass[request.priority]}`}>
                        {request.priority !== 'normal' && <AlertTriangle size={13} />}
                        {requestPriorityLabels[request.priority]}
                      </span>
                    </td>
                    <td className={request.isOverdue ? 'is-danger' : ''}>{request.dueLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredRequests.length === 0 && (
              <div className="requests-empty-state">
                <strong>Заявки не найдены</strong>
                <span>Измените фильтры или создайте новую заявку.</span>
              </div>
            )}
          </div>
        </section>

        <RequestInspector
          activeTab={activeTab}
          onAssign={() => setIsAssignModalOpen(true)}
          onCancel={() => changeStatus('cancelled', 'Заявка отменена')}
          onContinue={() => changeStatus('in_progress', 'Работа по заявке продолжена')}
          onGeneratePdf={generateActPdf}
          onOpenTab={setActiveTab}
          onSignAct={signAct}
          onToggleChecklistItem={toggleChecklistItem}
          onUpdateControlResult={setControlResult}
          request={selectedRequest}
        />
      </div>

      <CreateRequestModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={createRequest}
        requestsCount={requests.length}
      />
      <AssignExecutorModal
        currentExecutor={selectedRequest.executor}
        isOpen={isAssignModalOpen}
        key={selectedRequest.id}
        onAssign={assignExecutor}
        onClose={() => setIsAssignModalOpen(false)}
      />
    </PageContainer>
  )
}

function getRequestsSummary(requests: ServiceRequest[]) {
  const completed = requests.filter((request) => request.status === 'completed').length
  const inWork = requests.filter((request) => ['accepted', 'in_progress', 'paused'].includes(request.status)).length
  const urgent = requests.filter((request) => request.priority === 'urgent' || request.priority === 'critical').length
  const attention = requests.filter((request) => request.requiresAttention || request.isOverdue).length

  return {
    attention,
    completed,
    completion: requests.length > 0 ? Math.round((completed / requests.length) * 100) : 0,
    inWork,
    total: requests.length,
    urgent,
  }
}

function SummaryStrip({ summary }: { summary: ReturnType<typeof getRequestsSummary> }) {
  const items = [
    { label: 'Всего заявок', value: summary.total, tone: 'slate' },
    { label: 'Требуют внимания', value: summary.attention, tone: 'red' },
    { label: 'В работе', value: summary.inWork, tone: 'blue' },
    { label: 'Завершено', value: summary.completed, tone: 'green' },
    { label: 'Выполнение', value: `${summary.completion}%`, tone: 'teal' },
  ]

  return (
    <section className="requests-summary-strip" aria-label="Сводка заявок">
      {items.map((item) => (
        <div className={`requests-summary-strip__item requests-summary-strip__item--${item.tone}`} key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </div>
      ))}
    </section>
  )
}

type FilterGroupProps = {
  options: Array<{ id: string; label: string }>
  value: string
  onChange: (value: string) => void
}

function FilterGroup({ options, value, onChange }: FilterGroupProps) {
  return (
    <div className="request-filter-pills">
      {options.map((option) => (
        <button
          className={option.id === value ? 'is-active' : ''}
          key={option.id}
          onClick={() => onChange(option.id)}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function RequestInspector({
  activeTab,
  onAssign,
  onCancel,
  onContinue,
  onGeneratePdf,
  onOpenTab,
  onSignAct,
  onToggleChecklistItem,
  onUpdateControlResult,
  request,
}: {
  activeTab: RequestsTab
  onAssign: () => void
  onCancel: () => void
  onContinue: () => void
  onGeneratePdf: () => void
  onOpenTab: (tab: RequestsTab) => void
  onSignAct: () => void
  onToggleChecklistItem: (itemId: string) => void
  onUpdateControlResult: (controlResult: ServiceRequest['act']['controlResult']) => void
  request: ServiceRequest
}) {
  return (
    <aside className="request-inspector">
      <header className="request-inspector__head">
        <div>
          <span>{request.number}</span>
          <h2>{request.title}</h2>
          <p>{request.subscriber}</p>
        </div>
        <div className="request-inspector__chips">
          <span className={`request-chip ${statusToneClass[request.status]}`}>{requestStatusLabels[request.status]}</span>
          <span className={`request-chip ${priorityToneClass[request.priority]}`}>{requestPriorityLabels[request.priority]}</span>
        </div>
      </header>

      <nav className="request-inspector__tabs" aria-label="Разделы заявки">
        <button className={activeTab === 'info' ? 'is-active' : ''} onClick={() => onOpenTab('info')} type="button">
          Информация
        </button>
        <button className={activeTab === 'inspection' ? 'is-active' : ''} onClick={() => onOpenTab('inspection')} type="button">
          Осмотр
        </button>
        <button className={activeTab === 'act' ? 'is-active' : ''} onClick={() => onOpenTab('act')} type="button">
          Акт
        </button>
      </nav>

      <div className="request-inspector__content">
        {activeTab === 'info' && (
          <RequestInfoTab
            onAssign={onAssign}
            onOpenTab={onOpenTab}
            request={request}
          />
        )}
        {activeTab === 'inspection' && (
          <RequestInspectionTab
            onCancel={onCancel}
            onContinue={onContinue}
            onToggleChecklistItem={onToggleChecklistItem}
            onUpdateControlResult={onUpdateControlResult}
            request={request}
          />
        )}
        {activeTab === 'act' && (
          <RequestActTab
            onGeneratePdf={onGeneratePdf}
            onSignAct={onSignAct}
            request={request}
          />
        )}
      </div>
    </aside>
  )
}

function RequestInfoTab({
  onAssign,
  request,
  onOpenTab,
}: {
  onAssign: () => void
  request: ServiceRequest
  onOpenTab: (tab: RequestsTab) => void
}) {
  return (
    <>
      {request.pauseReason && (
        <div className="request-state-note">
          <strong>Работа на паузе</strong>
          <span>{request.pauseReason}</span>
        </div>
      )}

      <div className="request-info-grid">
        <InfoCell icon={<UserRound size={18} />} label="Абонент" value={request.subscriber} />
        <InfoCell icon={<FileText size={18} />} label="Лицевой счёт" value={request.account} />
        <InfoCell icon={<MapPin size={18} />} label="Адрес" value={request.address} />
        <InfoCell icon={<Phone size={18} />} label="Телефон" value={request.phone} />
        <InfoCell label="Ресурс" value={requestResourceLabels[request.resource]} />
        <InfoCell
          icon={<UserRound size={18} />}
          label="Исполнитель"
          onClick={onAssign}
          value={request.executor}
        />
      </div>

      <CompactSection count={request.materials.length} title="Материалы">
        <div className="request-attachments-list">
          {request.materials.length > 0 ? request.materials.map((material) => (
            <div key={material.id}>
              <Camera size={17} />
              <span>{material.label}</span>
              <strong>{material.kind === 'video' ? material.duration ?? 'Видео' : 'Фото'}</strong>
            </div>
          )) : <p>Материалы пока не приложены.</p>}
        </div>
      </CompactSection>

      <CompactSection count={request.documents.length} title="Документы">
        <div className="request-attachments-list">
          {request.documents.length > 0 ? request.documents.map((document) => (
            <div key={document.id}>
              <FileText size={17} />
              <span>{document.title}</span>
              <strong>{document.format}</strong>
            </div>
          )) : <p>Документы пока не приложены.</p>}
        </div>
      </CompactSection>

      <CompactSection count={request.history.length} title="История">
        <div className="request-history-list">
          {request.history.map((item) => (
            <div key={item.id}>
              <strong>{item.title}</strong>
              <span>{item.meta}</span>
            </div>
          ))}
        </div>
      </CompactSection>

      <footer className="request-inspector__footer">
        <button className="request-secondary-action" onClick={() => onOpenTab('inspection')} type="button">
          <ClipboardCheck size={18} />
          Осмотр
        </button>
        <button className="request-primary-action" onClick={() => onOpenTab('act')} type="button">
          <FileText size={18} />
          Открыть акт
        </button>
      </footer>
    </>
  )
}

function CompactSection({ children, count, title }: { children: ReactNode; count?: number; title: string }) {
  return (
    <section className="request-compact-section">
      <header>
        <h3>{title}</h3>
        {typeof count === 'number' && <span>{count}</span>}
      </header>
      {children}
    </section>
  )
}

function InfoCell({
  icon,
  label,
  onClick,
  value,
}: {
  icon?: ReactNode
  label: string
  onClick?: () => void
  value: string
}) {
  const content = (
    <>
      {icon && <span>{icon}</span>}
      <div>
        <strong>{label}</strong>
        <p>{value}</p>
      </div>
    </>
  )

  if (onClick) {
    return (
      <button className="request-info-cell request-info-cell--button" onClick={onClick} type="button">
        {content}
      </button>
    )
  }

  return (
    <div className="request-info-cell">
      {content}
    </div>
  )
}

function RequestInspectionTab({
  onCancel,
  onContinue,
  onToggleChecklistItem,
  onUpdateControlResult,
  request,
}: {
  onCancel: () => void
  onContinue: () => void
  onToggleChecklistItem: (itemId: string) => void
  onUpdateControlResult: (controlResult: ServiceRequest['act']['controlResult']) => void
  request: ServiceRequest
}) {
  const completed = getCompletedChecklistCount(request)
  const percent = Math.round((completed / request.checklist.length) * 100)

  return (
    <>
      <div className="request-inspection-summary">
        <div>
          <span>Обязательные пункты</span>
          <strong>{completed} из {request.checklist.length}</strong>
        </div>
        <div className="requests-progress-row__bar">
          <span style={{ width: `${percent}%` }} />
        </div>
      </div>

      {request.status === 'paused' && (
        <div className="request-state-note">
          <strong>Редактирование недоступно</strong>
          <span>Осмотр на паузе. Продолжите работу, чтобы снова вносить изменения.</span>
        </div>
      )}

      <div className="request-work-actions">
        <button onClick={onContinue} type="button">
          <Check size={18} />
          Продолжить
        </button>
        <button onClick={onCancel} type="button">
          <X size={18} />
          Отменить заявку
        </button>
      </div>

      <CompactSection count={percent} title="Чек-лист">
        <div className="request-checklist-table">
          {request.checklist.map((item) => (
            <button
              className={item.checked ? 'is-checked' : ''}
              key={item.id}
              onClick={() => onToggleChecklistItem(item.id)}
              type="button"
            >
              <span>{item.checked && <Check size={14} />}</span>
              <p>{item.label}{item.required && <em>*</em>}</p>
            </button>
          ))}
        </div>
      </CompactSection>

      <CompactSection title="Результат контроля">
        <div className="request-result-row">
          <button
            className={request.act.controlResult === 'passed' ? 'is-active' : ''}
            onClick={() => onUpdateControlResult('passed')}
            type="button"
          >
            Соответствует
          </button>
          <button
            className={request.act.controlResult === 'violation' ? 'is-danger' : ''}
            onClick={() => onUpdateControlResult('violation')}
            type="button"
          >
            Выявлено нарушение
          </button>
        </div>
      </CompactSection>
    </>
  )
}

function RequestActTab({
  onGeneratePdf,
  onSignAct,
  request,
}: {
  onGeneratePdf: () => void
  onSignAct: () => void
  request: ServiceRequest
}) {
  const canSign = request.checklist.every((item) => !item.required || item.checked)

  return (
    <>
      {request.act.signedAt ? (
        <div className="request-success-callout">
          <strong>Электронная подпись сохранена, осмотр завершён</strong>
          <span>{request.act.signedBy} · {request.act.signedAt}</span>
        </div>
      ) : (
        <div className="request-state-note">
          <strong>Акт ожидает заполнения</strong>
          <span>После завершения осмотра можно сформировать PDF и подписать акт.</span>
        </div>
      )}

      <div className="request-info-grid">
        <InfoCell
          icon={request.act.controlResult === 'violation' ? <X size={18} /> : <Check size={18} />}
          label="Контроль"
          value={request.act.controlResult === 'violation' ? 'Выявлено нарушение' : 'Соответствует'}
        />
        <InfoCell
          icon={<FileText size={18} />}
          label="Описание"
          value={request.act.violationDescription ?? 'Нарушения не зафиксированы'}
        />
        <InfoCell icon={<BadgeCheck size={18} />} label="Ресурс" value={requestResourceLabels[request.resource]} />
        <InfoCell icon={<Camera size={18} />} label="Материалы" value={`${request.materials.length} файлов приложено`} />
      </div>

      <footer className="request-inspector__footer">
        <button className="request-secondary-action" onClick={onGeneratePdf} type="button">
          <FileDown size={18} />
          Сформировать PDF
        </button>
        <button className="request-primary-action" disabled={!canSign} onClick={onSignAct} type="button">
          <Check size={18} />
          {request.act.signedAt ? 'Акт подписан' : 'Подписать акт'}
        </button>
      </footer>
    </>
  )
}

type CreateRequestModalProps = {
  isOpen: boolean
  onClose: () => void
  onCreate: (request: ServiceRequest) => Promise<void>
  requestsCount: number
}

function CreateRequestModal({ isOpen, onClose, onCreate, requestsCount }: CreateRequestModalProps) {
  const [title, setTitle] = useState('Диагностика аварийного оборудования')
  const [subscriber, setSubscriber] = useState('ТП №1')
  const [address, setAddress] = useState('Тяговая подстанция №1')
  const [phone, setPhone] = useState('')
  const [resource, setResource] = useState<ServiceRequestResource>('equipment')
  const [priority, setPriority] = useState<ServiceRequestPriority>('normal')
  const [isSubmitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    const numericId = 28480 + requestsCount + 1
    try {
      await onCreate({
        id: `req-${numericId}`,
        number: `ЗН-${numericId}`,
        title,
        subscriber,
        account: '',
        address,
        phone,
        resource,
        status: 'new',
        priority,
        dueLabel: 'Сегодня',
        requiresAttention: priority !== 'normal',
        position: null,
        executor: 'Не назначен',
        materials: [],
        documents: [],
        history: [{ id: `h-created-${numericId}`, title: 'Заявка создана диспетчером', meta: 'Только что · Диспетчер' }],
        checklist: [
          { id: `c-${numericId}-1`, label: 'Проверить состояние оборудования', required: true, checked: false },
          { id: `c-${numericId}-2`, label: 'Зафиксировать показания', required: true, checked: false },
          { id: `c-${numericId}-3`, label: 'Определить ремонтные работы', required: true, checked: false },
        ],
        act: { controlResult: 'pending' },
      })
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось создать заявку')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal className="request-add-modal" isOpen={isOpen} onClose={onClose} title="Добавить заявку">
      <form className="request-add-form" onSubmit={submitRequest}>
        <label>
          <span>Название</span>
          <input onChange={(event) => setTitle(event.target.value)} required value={title} />
        </label>
        <label>
          <span>Абонент или объект</span>
          <input onChange={(event) => setSubscriber(event.target.value)} required value={subscriber} />
        </label>
        <label>
          <span>Адрес</span>
          <input onChange={(event) => setAddress(event.target.value)} required value={address} />
        </label>
        <label>
          <span>Телефон</span>
          <input onChange={(event) => setPhone(event.target.value)} required value={phone} />
        </label>
        <div className="request-add-form__grid">
          <CustomSelect
            label="Ресурс"
            onChange={setResource}
            options={[
              { label: requestResourceLabels.equipment, value: 'equipment' },
              { label: requestResourceLabels.traction_power, value: 'traction_power' },
            ]}
            value={resource}
          />
          <CustomSelect
            label="Приоритет"
            onChange={setPriority}
            options={requestPriorityOptions}
            value={priority}
          />
        </div>
        {error ? <div className="alarm-form-modal__error">{error}</div> : null}
        <footer>
          <button className="request-secondary-action" onClick={onClose} type="button">
            Отмена
          </button>
          <button className="request-primary-action" disabled={isSubmitting} type="submit">
            <Plus size={18} />
            Создать
          </button>
        </footer>
      </form>
    </Modal>
  )
}

type AssignExecutorModalProps = {
  currentExecutor: string
  isOpen: boolean
  onAssign: (executor: string) => void
  onClose: () => void
}

function AssignExecutorModal({ currentExecutor, isOpen, onAssign, onClose }: AssignExecutorModalProps) {
  const [executor, setExecutor] = useState(
    currentExecutor === 'Не назначен' ? requestExecutors[0]?.fullName ?? '' : currentExecutor,
  )

  const submitExecutor = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (executor) {
      onAssign(executor)
    }
  }

  return (
    <Modal className="request-assign-modal" isOpen={isOpen} onClose={onClose} title="Назначить исполнителя">
      <form className="request-add-form" onSubmit={submitExecutor}>
        <CustomSelect
          label="Исполнитель"
          onChange={setExecutor}
          options={requestExecutors.map((user) => ({
            label: `${user.fullName} · ${user.role}`,
            value: user.fullName,
          }))}
          value={executor}
        />
        <footer>
          <button className="request-secondary-action" onClick={onClose} type="button">
            Отмена
          </button>
          <button className="request-primary-action" type="submit">
            <UserRound size={18} />
            Назначить
          </button>
        </footer>
      </form>
    </Modal>
  )
}
