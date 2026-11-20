import { Link } from 'react-router-dom'
import { Network, Cpu, ArrowUpRight } from 'lucide-react'
import { hasDefaultScheme, readStoredScheme, stationSchemeKey } from '../../../shared/ui/scheme-elements'
import {
  substationStatusLabels,
  substationSummary,
  type SubstationMarker,
} from '../model/substations'

type SubstationDetailsPanelProps = {
  marker: SubstationMarker | null
}

const statusToneClass = {
  online: 'text-[#15803d]',
  unstable: 'text-[#a16207]',
  alarm: 'text-[#b91c1c]',
} as const

export function SubstationDetailsPanel({ marker }: SubstationDetailsPanelProps) {
  if (!marker) {
    return null
  }

  const number = Number(marker.id.replace('tp-', ''))
  const hasScheme = hasDefaultScheme(number) || Boolean(readStoredScheme(stationSchemeKey(number)))

  return (
    <aside className="flex w-[382px] shrink-0 flex-col gap-3 max-[1280px]:w-full">
      <section className="rounded-lg border border-[#e5e7eb] bg-white px-[17px] py-[17px]">
        <div className="flex h-[82px] flex-col">
          <div className="flex h-6 items-start justify-between">
            <h2 className="m-0 text-[20px] font-semibold leading-6 text-[#111827]">
              {marker.title}
            </h2>
            <div
              className={`mt-1.5 flex items-center gap-[5px] text-[14px] leading-[18px] ${statusToneClass[marker.status]}`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              <span>{substationStatusLabels[marker.status]}</span>
            </div>
          </div>

          <InfoRow label="Напряжение" value={marker.voltage} />
          <InfoRow label="Нагрузка" value={`${marker.load}%`} className="pt-[7px]" />

          <div className="mt-[7px] h-1 overflow-hidden rounded bg-[#e5e7eb]">
            <div className="h-full rounded bg-[#34d399]" style={{ width: `${marker.load}%` }} />
          </div>
        </div>

        <div className="map-station-links">
          {hasScheme ? <Link to={`/schemes?tp=${number}`}><Network size={16} aria-hidden="true" />Перейти к мнемосхеме<ArrowUpRight size={16} aria-hidden="true" /></Link> : <span className="map-station-links__unavailable">Мнемосхема ТП №{number} пока не добавлена</span>}
          <Link to={`/devices?tab=substations&tp=${number}`}><Cpu size={16} aria-hidden="true" />Перейти к подстанции<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>

      <section className="rounded-lg border border-[#e5e7eb] bg-white px-[17px] py-[17px]">
        <h3 className="m-0 text-[14px] font-semibold uppercase leading-[18px] text-[#6b7280]">
          Сводка
        </h3>

        <div className="mt-[10px] flex flex-col">
          <InfoRow label="Всего узлов" value={String(substationSummary.total)} />
          <InfoRow label="В сети" value={String(substationSummary.online)} valueClassName="text-[#34d399]" className="pt-[7px]" />
          <InfoRow label="Аварийных" value={String(substationSummary.alarm)} valueClassName="text-[#ff5c58]" className="pt-[7px]" />
          <InfoRow label="Нестабильных" value={String(substationSummary.unstable)} valueClassName="text-[#f5aa27]" className="pt-[7px]" />
          <InfoRow label="Отключено" value={String(substationSummary.disabled)} className="pt-[7px]" />
          <InfoRow label="Активных линий" value={substationSummary.activeLines} className="pt-[7px]" />
        </div>
      </section>
    </aside>
  )
}

type InfoRowProps = {
  label: string
  value: string
  className?: string
  valueClassName?: string
}

function InfoRow({ label, value, className = '', valueClassName = '' }: InfoRowProps) {
  return (
    <div className={`flex min-h-5 items-start justify-between ${className}`}>
      <span className="text-[14px] leading-[18px] text-[#6b7280]">{label}</span>
      <span className={`text-[14px] leading-5 text-[#111827] ${valueClassName}`}>{value}</span>
    </div>
  )
}
