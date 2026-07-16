import L from 'leaflet'
import type { SubstationMarker } from '../model/substations'

function markerHtml(marker: SubstationMarker, isSelected: boolean) {
  return `
    <div class="substation-marker substation-marker--${marker.tone}${isSelected ? ' substation-marker--selected' : ''}" aria-label="${marker.title}">
      <span class="substation-marker__ring substation-marker__ring--outer"></span>
      <span class="substation-marker__ring substation-marker__ring--inner"></span>
      <span class="substation-marker__label">${marker.title}</span>
      <span class="substation-marker__dot"></span>
    </div>
  `
}

export function createSubstationMapMarker(marker: SubstationMarker, isSelected = false) {
  return L.divIcon({
    html: markerHtml(marker, isSelected),
    className: 'substation-marker-icon',
    iconSize: [82, 82],
    iconAnchor: [41, 41],
  })
}
