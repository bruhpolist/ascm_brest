import { useState } from 'react'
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

  return (
    <section className="-mx-10 -mb-[60px] -mt-9 px-16 pb-[108px] pt-16 max-[900px]:px-6 max-[900px]:pt-8">
      <div className="mx-auto flex max-w-[1572px] items-start justify-between gap-6">
        <div>
          <h1 className="m-0 text-[30px] font-semibold leading-[33px] text-[#111827]">Карты</h1>
          <p className="m-0 pt-0.5 text-[14px] leading-5 text-[#6b7280]">
            Топологическая схема сети подстанций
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

      <div className="mx-auto mt-2 grid max-w-[1572px] grid-cols-[minmax(0,1178px)_382px] gap-3 max-[1280px]:grid-cols-1">
        <SubstationsMapSection
          className="h-[825px] max-[1280px]:h-[68vw] max-[900px]:h-[520px]"
          onMarkerSelect={setSelectedMarker}
          selectedMarkerId={selectedMarker?.id}
        />
        <SubstationDetailsPanel marker={selectedMarker} />
      </div>
    </section>
  )
}
