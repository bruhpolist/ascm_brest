import {
  substationStatusLabels,
  substationSummary,
  type SubstationMarker,
} from '../model/substations'

type SubstationDetailsPanelProps = {
  marker: SubstationMarker | null
}

const statusToneClass = {
  online: 'bg-[#34d399] text-[#34d399]',
  unstable: 'bg-[#f5aa27] text-[#f5aa27]',
  alarm: 'bg-[#ff5c58] text-[#ff5c58]',
} as const

export function SubstationDetailsPanel({ marker }: SubstationDetailsPanelProps) {
  if (!marker) {
    return null
  }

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

        <button
          className="mt-2 h-8 w-full rounded-md border-0 bg-[#1f1f1f] px-3 text-[14px] font-medium leading-5 text-white"
          type="button"
        >
          Перейти к устройству
        </button>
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
