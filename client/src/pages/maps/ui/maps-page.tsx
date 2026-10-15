import { useState } from 'react'
import { PageContainer } from '../../../shared/ui/page-container'
import {
  filterServiceRequests,
  requestPriorityLabels,
  requestResourceFilters,
  requestResourceLabels,
  requestStatusFilters,
  requestStatusLabels,
  serviceRequests,
  type ServiceRequest,
  type ServiceRequestResource,
  type ServiceRequestStatus,
} from '../../../entities/service-request/model/service-requests'
import { ServiceRequestsMapSection } from '../../../widgets/service-requests-map/ui/service-requests-map-section'
import { SubstationDetailsPanel } from '../../../widgets/substations-map/ui/substation-details-panel'
import { SubstationsMapSection } from '../../../widgets/substations-map/ui/substations-map-section'
import {
  substationMarkers,
  type SubstationMarker,
} from '../../../widgets/substations-map/model/substations'

const statusLegend = [
  { label: 'В сети', color: 'bg-[#34d399]' },
  { label: 'Нестабильно', color: 'bg-[#f5aa27]' },
  { label: 'Авария', color: 'bg-[#ff5c58]' },
]

export function MapsPage() {
  const [selectedMarker, setSelectedMarker] = useState<SubstationMarker | null>(substationMarkers[5])
  const [activeTab, setActiveTab] = useState<'stations' | 'requests'>('stations')
  const [selectedRequest, setSelectedRequest] = useState<ServiceRequest>(serviceRequests[0])
  const [requestStatus, setRequestStatus] = useState<'all' | ServiceRequestStatus>('all')
  const [requestResource, setRequestResource] = useState<'all' | ServiceRequestResource>('all')
  const filteredRequests = filterServiceRequests(serviceRequests, '', requestStatus, requestResource)

  return (
    <PageContainer className="maps-page">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="m-0 text-[30px] font-semibold leading-[33px] text-[#111827]">Карты</h1>
          <p className="m-0 pt-0.5 text-[14px] leading-5 text-[#6b7280]">
            Топологическая схема тяговых подстанций
          </p>
        </div>

        <div className="mt-[18px] flex items-center gap-3.5 max-[760px]:hidden">
          {statusLegend.map((status) => (
            <div className="flex h-[17px] items-center gap-[5px]" key={status.label}>
              <span className={`h-2 w-2 rounded-full ${status.color}`} />
              <span className="text-[12px] leading-[17px] text-[#6b7280]">{status.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="maps-tabs" aria-label="Тип карты">
        <button
          className={activeTab === 'stations' ? 'is-active' : ''}
          onClick={() => setActiveTab('stations')}
          type="button"
        >
          Тяговые подстанции
        </button>
        <button
          className={activeTab === 'requests' ? 'is-active' : ''}
          onClick={() => setActiveTab('requests')}
          type="button"
        >
          Заявки
        </button>
      </div>

      {activeTab === 'stations' ? (
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_382px] gap-3 max-[1280px]:grid-cols-1">
          <SubstationsMapSection
            className="h-[825px] max-[1280px]:h-[68vw] max-[900px]:h-[520px]"
            onMarkerSelect={setSelectedMarker}
            selectedMarkerId={selectedMarker?.id}
          />
          <SubstationDetailsPanel marker={selectedMarker} />
        </div>
      ) : (
        <div className="maps-requests-layout">
          <section className="maps-requests-filters">
            <MapFilterGroup
              label="Статус"
              options={requestStatusFilters}
              value={requestStatus}
              onChange={(value) => setRequestStatus(value as 'all' | ServiceRequestStatus)}
            />
            <MapFilterGroup
              label="Ресурс"
              options={requestResourceFilters}
              value={requestResource}
              onChange={(value) => setRequestResource(value as 'all' | ServiceRequestResource)}
            />
          </section>

          <div className="grid grid-cols-[minmax(0,1fr)_382px] gap-3 max-[1280px]:grid-cols-1">
            <ServiceRequestsMapSection
              className="h-[745px] max-[1280px]:h-[68vw] max-[900px]:h-[520px]"
              onRequestSelect={setSelectedRequest}
              requests={filteredRequests}
              selectedRequestId={selectedRequest.id}
            />
            <RequestMapDetails request={selectedRequest} />
          </div>
        </div>
      )}
    </PageContainer>
  )
}

function MapFilterGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Array<{ id: string; label: string }>
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="maps-filter-group">
      <span>{label}</span>
      <div>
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
    </div>
  )
}

function RequestMapDetails({ request }: { request: ServiceRequest }) {
  return (
    <aside className="request-map-details">
      <div>
        <span>{request.number}</span>
        <h2>{request.title}</h2>
        <p>{request.subscriber}</p>
      </div>

      <div className="request-map-details__badges">
        <span>{requestPriorityLabels[request.priority]}</span>
        <span>{requestStatusLabels[request.status]}</span>
      </div>

      <dl>
        <div>
          <dt>Ресурс</dt>
          <dd>{requestResourceLabels[request.resource]}</dd>
        </div>
        <div>
          <dt>Адрес</dt>
          <dd>{request.address}</dd>
        </div>
        <div>
          <dt>Исполнитель</dt>
          <dd>{request.executor}</dd>
        </div>
        <div>
          <dt>Срок</dt>
          <dd className={request.isOverdue ? 'is-danger' : ''}>{request.dueLabel}</dd>
        </div>
      </dl>
    </aside>
  )
}
