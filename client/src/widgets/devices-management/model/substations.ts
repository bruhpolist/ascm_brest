export type SubstationStatus = 'online' | 'offline'
export type SubstationInnerTab = 'inputs' | 'aggregates' | 'feeders'
export type ControlState = 'enabled' | 'disabled'

export type ControlCard = {
  id: string
  label: string
  mode: 'ТУ' | 'МУ'
  state: ControlState
  text: string
  voltage?: string
  variant: 'breaker' | 'aggregate'
}

export type SubstationControlPanel = {
  states: Array<{ label: string; state: ControlState }>
  state: ControlState
  title: string
}

export type ManagedSubstation = {
  id: string
  label: string
  status: SubstationStatus
  inputs: ControlCard[]
  aggregates: ControlCard[]
  feeders: ControlCard[]
  controlPanel: SubstationControlPanel
}

const substationCardsConfig: Record<number, { aggregates: number; disabled: number[]; feeders: string[]; inputs: number }> = {
  1: { aggregates: 3, disabled: [1, 5, 6, 7], feeders: ['ЛВ1', 'ЛВ2', 'ЛВ3', 'ЛВ4', 'ЛВ5', 'ЛВ6', 'ЛВ7', 'ЗВ'], inputs: 2 },
  2: { aggregates: 2, disabled: [3], feeders: ['ЛВ1', 'ЛВ2', 'ЛВ3', 'ЗВ'], inputs: 3 },
  3: { aggregates: 4, disabled: [1, 2, 6], feeders: ['ЛВ1', 'ЛВ2', 'ЛВ3', 'ЛВ4', 'ЛВ5', 'ЛВ6'], inputs: 1 },
  4: { aggregates: 1, disabled: [], feeders: ['ЛВ1', 'ЛВ2', 'ЗВ'], inputs: 2 },
  5: { aggregates: 3, disabled: [2, 4], feeders: ['ЛВ1', 'ЛВ2', 'ЛВ3', 'ЛВ4'], inputs: 4 },
  6: { aggregates: 2, disabled: [1, 2, 5], feeders: ['ЛВ1', 'ЛВ2', 'ЛВ3', 'ЛВ4', 'ЛВ5'], inputs: 2 },
  7: { aggregates: 5, disabled: [4], feeders: ['ЛВ1', 'ЛВ2', 'ЛВ3', 'ЛВ4', 'ЛВ5', 'ЛВ6', 'ЗВ'], inputs: 3 },
  8: { aggregates: 2, disabled: [1, 3, 4], feeders: ['ЛВ1', 'ЛВ2', 'ЛВ3', 'ЛВ4'], inputs: 1 },
  9: { aggregates: 4, disabled: [2, 7], feeders: ['ЛВ1', 'ЛВ2', 'ЛВ3', 'ЛВ4', 'ЛВ5', 'ЛВ6', 'ЛВ7'], inputs: 2 },
  10: { aggregates: 1, disabled: [1], feeders: ['ЛВ1', 'ЛВ2'], inputs: 3 },
}

function getState(index: number, disabled: number[]): ControlState {
  return disabled.includes(index) ? 'disabled' : 'enabled'
}

function createInputs(substationNumber: number, count: number, disabled: number[]): ControlCard[] {
  return Array.from({ length: count }, (_, index) => {
    const number = index + 1

    return {
      id: `tp-${substationNumber}-mv-${number}`,
      label: `МВ${number}`,
      mode: 'ТУ',
      state: getState(number, disabled),
      text: `Ввод ${number}`,
      variant: 'breaker',
    }
  })
}

function createAggregates(substationNumber: number, count: number, disabled: number[]): ControlCard[] {
  return Array.from({ length: count }, (_, index) => {
    const number = index + 1

    return {
      id: `tp-${substationNumber}-a-${number}`,
      label: `А${number}`,
      mode: number % 3 === 0 ? 'МУ' : 'ТУ',
      state: getState(number, disabled),
      text: `Агрегат ${number}`,
      variant: 'aggregate',
    }
  })
}

function createFeeders(substationNumber: number, labels: string[], disabled: number[]): ControlCard[] {
  return labels.map((label, index) => {
    const number = index + 1

    return {
      id: `tp-${substationNumber}-feeder-${label.toLowerCase()}`,
      label,
      mode: 'ТУ',
      state: getState(number, disabled),
      text: label === 'ЗВ' ? 'Запасной ввод' : `Фидер ${label.replace('ЛВ', '')}`,
      variant: 'breaker',
      voltage: '+600В',
    }
  })
}

const panelStates: SubstationControlPanel['states'] = [
  { label: 'Землянная защита', state: 'enabled' },
  { label: 'КЗ на линии +600В', state: 'enabled' },
  { label: 'Пожар', state: 'disabled' },
  { label: 'Дверь', state: 'enabled' },
  { label: 'Потенциальная защита', state: 'enabled' },
]

export const managedSubstations: ManagedSubstation[] = Array.from({ length: 10 }, (_, index) => {
  const number = index + 1
  const config = substationCardsConfig[number]
  const offline = [3, 6, 8, 9, 10].includes(number)

  return {
    id: `tp-${number}`,
    label: `ТП${number}`,
    status: offline ? 'offline' : 'online',
    inputs: createInputs(number, config.inputs, config.disabled),
    aggregates: createAggregates(number, config.aggregates, config.disabled),
    feeders: createFeeders(number, config.feeders, config.disabled),
    controlPanel: {
      title: 'Контроль отопления ТП',
      state: number === 3 ? 'disabled' : 'enabled',
      states: panelStates,
    },
  }
})
