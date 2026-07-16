import { MapContainer, Marker, TileLayer } from 'react-leaflet'
import { createSubstationMapMarker } from './substation-map-marker'
import { substationMarkers, type SubstationMarker } from '../model/substations'

const minskCenter: [number, number] = [53.9023, 27.5619]

type SubstationsMapSectionProps = {
  className?: string
  selectedMarkerId?: string
  onMarkerSelect?: (marker: SubstationMarker) => void
}

export function SubstationsMapSection({
  className = '',
  selectedMarkerId,
  onMarkerSelect,
}: SubstationsMapSectionProps) {
  return (
    <section className={`substations-map ${className}`} aria-label="Карта подстанций">
      <MapContainer
        attributionControl={false}
        center={minskCenter}
        className="substations-map__canvas"
        maxZoom={15}
        minZoom={10}
        scrollWheelZoom={false}
        zoom={11}
        zoomControl={false}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {substationMarkers.map((marker) => (
          <Marker
            eventHandlers={{
              click: () => onMarkerSelect?.(marker),
            }}
            icon={createSubstationMapMarker(marker, marker.id === selectedMarkerId)}
            key={marker.id}
            position={marker.position}
          />
        ))}
      </MapContainer>
    </section>
  )
}
