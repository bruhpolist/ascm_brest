import { MapContainer, Marker, TileLayer } from 'react-leaflet'
import type { ServiceRequest } from '../../../entities/service-request/model/service-requests'
import { createServiceRequestMapMarker } from './service-request-map-marker'

const gomelCenter: [number, number] = [52.4345, 30.9754]

type ServiceRequestsMapSectionProps = {
  className?: string
  requests: ServiceRequest[]
  selectedRequestId?: string
  onRequestSelect?: (request: ServiceRequest) => void
}

export function ServiceRequestsMapSection({
  className = '',
  requests,
  selectedRequestId,
  onRequestSelect,
}: ServiceRequestsMapSectionProps) {
  return (
    <section className={`substations-map requests-map ${className}`} aria-label="Карта заявок">
      <MapContainer
        attributionControl={false}
        center={gomelCenter}
        className="substations-map__canvas"
        maxZoom={15}
        minZoom={11}
        scrollWheelZoom={false}
        zoom={12}
        zoomControl={false}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {requests.filter((request) => request.position != null).map((request) => (
          <Marker
            eventHandlers={{
              click: () => onRequestSelect?.(request),
            }}
            icon={createServiceRequestMapMarker(request, request.id === selectedRequestId)}
            key={request.id}
            position={request.position!}
          />
        ))}
      </MapContainer>
    </section>
  )
}
