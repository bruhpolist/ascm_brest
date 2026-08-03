import { useMemo, useState } from 'react'
import {
  managedSubstations,
  type ControlCard,
  type ControlState,
  type SubstationInnerTab,
} from '../model/substations'

const sectionTabs: Array<{ id: SubstationInnerTab; label: string }> = [
  { id: 'inputs', label: 'Вводы' },
  { id: 'aggregates', label: 'Агрегаты' },
  { id: 'feeders', label: 'Фидеры' },
]

function MinusBreakerIcon() {
  return (
    <svg aria-hidden="true" className="h-[22px] w-[22px]" fill="none" viewBox="0 0 22 22">
      <path d="M6.5 11H15.5" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" />
    </svg>
  )
}

function OnBreakerIcon() {
  return (
    <svg aria-hidden="true" className="h-[22px] w-[22px]" fill="none" viewBox="0 0 22 22">
      <path d="M11 6.5V15.5" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" />
    </svg>
  )
}

function DiodeIcon() {
  return (
    <svg aria-hidden="true" className="h-[26px] w-[33px] rotate-90" fill="none" viewBox="0 0 33 26">
      <path d="M4 13H29" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
      <path d="M13 5L23 13L13 21V5Z" fill="currentColor" />
      <path d="M23.5 5V21" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  )
}

function StateDot({ state }: { state: ControlState }) {
  return (
    <span
      className={state === 'enabled' ? 'h-[6px] w-[6px] rounded-full bg-[#30d158]' : 'h-[6px] w-[6px] rounded-full bg-[#ff3b30]'}
    />
  )
}

function ControlButtons({ state }: { state: ControlState }) {
  return (
    <div className="grid w-[160px] grid-cols-2 gap-[8px]">
      <button
        className={`h-[32px] rounded-[8px] text-[12px] font-medium leading-[17px] text-white ${state === 'enabled' ? 'bg-[#222020]' : 'bg-[#c8c6c6]'}`}
        type="button"
      >
        Откл
      </button>
      <button
        className={`h-[32px] rounded-[8px] text-[12px] font-medium leading-[17px] text-white ${state === 'disabled' ? 'bg-[#222020]' : 'bg-[#c8c6c6]'}`}
        type="button"
      >
        Вкл
      </button>
    </div>
  )
}

function ControlIcon({ card }: { card: ControlCard }) {
  const isEnabled = card.state === 'enabled'
  const gradient = isEnabled
    ? 'linear-gradient(135deg, #30d158 0%, #34c759 100%)'
    : 'linear-gradient(135deg, #ff3b30 0%, #ff6060 100%)'
  const shadow = isEnabled ? 'drop-shadow-[0_4px_8px_rgba(52,199,89,0.4)]' : 'drop-shadow-[0_4px_8px_rgba(255,59,48,0.35)]'

  return (
    <div
      className={`grid h-[56px] w-[56px] shrink-0 place-items-center rounded-[12px] text-white ${shadow}`}
      style={{ backgroundImage: gradient }}
    >
      {isEnabled ? <OnBreakerIcon /> : <MinusBreakerIcon />}
    </div>
  )
}

function ControlCardView({ card, compact = false }: { card: ControlCard; compact?: boolean }) {
  const isEnabled = card.state === 'enabled'
  const widthClass = 'w-[220px] shrink-0'
  const dividerWidth = compact ? 'w-[180px]' : 'w-[180px]'

  return (
    <article className={`${widthClass} rounded-[16px] border border-[#eceaea] bg-white p-[21px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]`}>
      <div className="grid justify-items-center gap-[16px]">
        <div className="w-full text-left text-[12px] font-semibold uppercase leading-[16px] tracking-[1.2px] text-[#86868b]">
          {card.label}
        </div>

        <div className={card.variant === 'aggregate' ? 'flex gap-[12px]' : 'grid justify-items-center gap-[8px]'}>
          <ControlIcon card={card} />
          {card.variant === 'aggregate' ? (
            <div
              className={`grid h-[56px] w-[56px] place-items-center rounded-[12px] text-white ${isEnabled ? 'drop-shadow-[0_4px_8px_rgba(52,199,89,0.4)]' : 'drop-shadow-[0_4px_8px_rgba(255,59,48,0.35)]'}`}
              style={{ backgroundImage: isEnabled ? 'linear-gradient(135deg, #30d158 0%, #34c759 100%)' : 'linear-gradient(135deg, #ff3b30 0%, #ff6060 100%)' }}
            >
              <DiodeIcon />
            </div>
          ) : null}
          {card.voltage ? (
            <span className={`rounded-[8px] px-[12px] py-[4px] text-[11px] font-bold leading-[16px] tracking-[0.275px] ${isEnabled ? 'bg-[rgba(52,199,89,0.1)] text-[#30d158]' : 'bg-[rgba(255,59,48,0.1)] text-[#ff3b30]'}`}>
              {card.voltage}
            </span>
          ) : null}
        </div>

        <span className="rounded-[4px] bg-[rgba(255,59,48,0.12)] px-[8px] py-[2px] text-[10px] font-bold leading-[15px] tracking-[0.5px] text-[#ff3b30]">
          {card.mode}
        </span>

        {!card.voltage ? (
          <span className={`inline-flex items-center gap-[6px] rounded-full px-[12px] py-[4px] text-[12px] font-medium leading-[16px] ${isEnabled ? 'bg-[rgba(52,199,89,0.1)] text-[#30d158]' : 'bg-[rgba(255,59,48,0.1)] text-[#ff3b30]'}`}>
            <StateDot state={card.state} />
            {isEnabled ? 'Включён' : 'Отключён'}
          </span>
        ) : null}

        <div className={`h-px ${dividerWidth} bg-[rgba(0,0,0,0.06)]`} />
        <p className="m-0 text-center text-[12px] font-medium leading-[16px] text-[#1d1d1f]">{card.text}</p>
        <ControlButtons state={card.state} />
      </div>
    </article>
  )
}

type PanelState = {
  label: string
  state: ControlState
}

type PanelData = {
  state: ControlState
  states: PanelState[]
  title: string
}

function ControlPanel({ panel }: { panel: PanelData }) {
  const isEnabled = panel.state === 'enabled'

  return (
    <aside className="w-[280px] shrink-0 overflow-hidden rounded-[16px] border border-[#eceaea] bg-[#f5f5f5] p-px shadow-[0_1px_3px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)] max-[1180px]:w-full">
      <div className="border-b border-[rgba(0,0,0,0.06)] p-[20px]">
        <div className="flex items-center justify-between gap-[12px]">
          <h3 className="m-0 text-[18px] font-semibold leading-[24px] text-[#1d1d1f]">{panel.title}</h3>
          <span className={`inline-flex items-center gap-[6px] rounded-full px-[12px] py-[5px] text-[12px] font-semibold leading-[16px] ${isEnabled ? 'bg-[rgba(52,199,89,0.12)] text-[#30d158]' : 'bg-[rgba(255,59,48,0.12)] text-[#ff3b30]'}`}>
            <StateDot state={panel.state} />
            {isEnabled ? 'Вкл' : 'Откл'}
          </span>
        </div>
        <div className="mt-[16px]">
          <ControlButtons state={panel.state} />
        </div>
      </div>

      <div className="grid gap-[9px] p-[20px]">
        <p className="m-0 pb-[6px] text-[12px] font-semibold uppercase leading-[16px] tracking-[1.2px] text-[#86868b]">Состояния</p>
        {panel.states.map((item) => (
          <div
            className={`flex items-center justify-between rounded-[12px] px-[16px] py-[12px] ${item.state === 'enabled' ? 'bg-[rgba(52,199,89,0.08)]' : 'bg-[rgba(0,0,0,0.03)]'}`}
            key={item.label}
          >
            <span className="text-[13px] font-medium leading-[18px] text-[#1d1d1f]">{item.label}</span>
            <span className={item.state === 'enabled' ? 'h-[8px] w-[8px] rounded-full bg-[#30d158]' : 'h-[8px] w-[8px] rounded-full bg-[#ff3b30]'} />
          </div>
        ))}
      </div>
    </aside>
  )
}

function getPanelData(tab: SubstationInnerTab, cards: ControlCard[], fallback: PanelData): PanelData {
  if (tab === 'inputs') {
    return fallback
  }

  const disabledCount = cards.filter((card) => card.state === 'disabled').length
  const title = tab === 'aggregates' ? 'Контроль агрегатов ТП' : 'Контроль фидеров ТП'

  return {
    title,
    state: disabledCount > 0 ? 'disabled' : 'enabled',
    states: cards.map((card) => ({
      label: card.voltage ? `${card.label} ${card.voltage}` : card.label,
      state: card.state,
    })),
  }
}

export function SubstationsManagement() {
  const [activeSubstationId, setActiveSubstationId] = useState(managedSubstations[0].id)
  const [activeInnerTab, setActiveInnerTab] = useState<SubstationInnerTab>('inputs')
  const activeSubstation = useMemo(
    () => managedSubstations.find((substation) => substation.id === activeSubstationId) ?? managedSubstations[0],
    [activeSubstationId],
  )
  const cards = activeSubstation[activeInnerTab]
  const panel = getPanelData(activeInnerTab, cards, activeSubstation.controlPanel)

  return (
    <div className="grid gap-[24px]">
      <div className="overflow-x-auto rounded-[16px] border border-[#eceaea] bg-[#f5f5f5] p-[16px] shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
        <div className="flex min-w-[920px] items-center gap-[24px]">
          {managedSubstations.map((substation) => (
            <button
              className={`min-w-[64px] rounded-[12px] px-[12px] py-[8px] text-left transition ${activeSubstationId === substation.id ? 'bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'bg-transparent hover:bg-white/70'}`}
              key={substation.id}
              onClick={() => setActiveSubstationId(substation.id)}
              type="button"
            >
              <strong className="block text-center text-[14px] font-semibold leading-[20px] text-[#1d1d1f]">{substation.label}</strong>
              <span className={`mt-[2px] flex items-center justify-center gap-[4px] text-[9px] font-semibold leading-[12px] ${substation.status === 'online' ? 'text-[#30d158]' : 'text-[#ff3b30]'}`}>
                <StateDot state={substation.status === 'online' ? 'enabled' : 'disabled'} />
                {substation.status === 'online' ? 'Онлайн' : 'Офлайн'}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="inline-flex w-fit rounded-[8px] bg-[#f0f2f5] p-[2px]">
        {sectionTabs.map((tab) => (
          <button
            className={`h-[36px] rounded-[7px] px-[16px] text-[14px] font-medium leading-[20px] transition ${activeInnerTab === tab.id ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-[#86868b] hover:text-[#1d1d1f]'}`}
            key={tab.id}
            onClick={() => setActiveInnerTab(tab.id)}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex items-start justify-between gap-[24px] max-[1180px]:flex-col">
        <div className="flex min-w-0 flex-1 flex-wrap items-start gap-[16px]">
          {cards.map((card) => (
            <ControlCardView card={card} compact={activeInnerTab === 'feeders'} key={card.id} />
          ))}
        </div>

        <ControlPanel panel={panel} />
      </div>
    </div>
  )
}
