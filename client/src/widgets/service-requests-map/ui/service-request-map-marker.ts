import L from 'leaflet'
import type { ServiceRequest } from '../../../entities/service-request/model/service-requests'

function getTone(request: ServiceRequest) {
  if (request.priority === 'critical' || request.isOverdue) {
    return 'danger'
  }

  if (request.priority === 'urgent' || request.status === 'paused') {
    return 'warning'
  }

  if (request.status === 'completed') {
    return 'success'
  }

  return 'info'
}

export function createServiceRequestMapMarker(request: ServiceRequest, isSelected = false) {
  const tone = getTone(request)

  return L.divIcon({
    html: `
      <div class="request-map-marker request-map-marker--${tone}${isSelected ? ' request-map-marker--selected' : ''}">
        <span>${request.number}</span>
      </div>
    `,
    className: 'request-map-marker-icon',
    iconSize: [128, 42],
    iconAnchor: [64, 42],
  })
}
