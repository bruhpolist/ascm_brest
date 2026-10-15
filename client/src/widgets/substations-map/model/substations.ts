export type SubstationMarkerTone = 'success' | 'danger' | 'warning'

export type SubstationMarker = {
  id: string
  title: string
  position: [number, number]
  tone: SubstationMarkerTone
  status: 'online' | 'unstable' | 'alarm'
  voltage: string
  load: number
}

export const substationMarkers: SubstationMarker[] = [
  { id: 'tp-01', title: 'ТП №1', position: [53.935, 27.405], tone: 'success', status: 'online', voltage: '10.1 кВ', load: 52 },
  { id: 'tp-02', title: 'ТП №2', position: [53.984, 27.535], tone: 'success', status: 'online', voltage: '10.2 кВ', load: 47 },
  { id: 'tp-03', title: 'ТП №3', position: [53.895, 27.493], tone: 'warning', status: 'unstable', voltage: '10.0 кВ', load: 61 },
  { id: 'tp-04', title: 'ТП №4', position: [53.914, 27.625], tone: 'success', status: 'online', voltage: '10.3 кВ', load: 55 },
  { id: 'tp-05', title: 'ТП №5', position: [53.944, 27.732], tone: 'success', status: 'online', voltage: '9.1 кВ', load: 58 },
  { id: 'tp-06', title: 'ТП №6', position: [53.851, 27.665], tone: 'warning', status: 'unstable', voltage: '10.4 кВ', load: 67 },
  { id: 'tp-07', title: 'ТП №7', position: [53.835, 27.367], tone: 'success', status: 'online', voltage: '10.2 кВ', load: 49 },
  { id: 'tp-08', title: 'ТП №8', position: [53.805, 27.525], tone: 'danger', status: 'alarm', voltage: '9.4 кВ', load: 76 },
]

export const substationSummary = {
  total: 8,
  online: 5,
  alarm: 1,
  unstable: 2,
  disabled: 0,
  activeLines: '8 / 8',
}

export const substationStatusLabels = {
  online: 'В сети',
  unstable: 'Нестабильно',
  alarm: 'Авария',
} as const
