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
  { id: 'ps-01', title: 'ПС-01', position: [53.935, 27.405], tone: 'success', status: 'online', voltage: '10.1 кВ', load: 52 },
  { id: 'ps-02', title: 'ПС-02', position: [53.984, 27.535], tone: 'success', status: 'online', voltage: '10.2 кВ', load: 47 },
  { id: 'ps-03', title: 'ПС-03', position: [53.895, 27.493], tone: 'success', status: 'online', voltage: '10.0 кВ', load: 61 },
  { id: 'ps-04', title: 'ПС-04', position: [53.914, 27.625], tone: 'success', status: 'online', voltage: '10.3 кВ', load: 55 },
  { id: 'ps-05', title: 'ПС-08', position: [53.944, 27.732], tone: 'danger', status: 'alarm', voltage: '9.1 кВ', load: 88 },
  { id: 'ps-06', title: 'ПС-06', position: [53.851, 27.665], tone: 'success', status: 'online', voltage: '10.4 кВ', load: 58 },
  { id: 'ps-07', title: 'ПС-07', position: [53.835, 27.367], tone: 'success', status: 'online', voltage: '10.2 кВ', load: 49 },
  { id: 'ps-08', title: 'ПС-08', position: [53.805, 27.525], tone: 'danger', status: 'alarm', voltage: '9.4 кВ', load: 76 },
  { id: 'ps-09', title: 'ПС-08', position: [53.862, 27.755], tone: 'danger', status: 'alarm', voltage: '9.6 кВ', load: 81 },
  { id: 'ps-10', title: 'ПС-10', position: [53.774, 27.601], tone: 'success', status: 'online', voltage: '10.1 кВ', load: 44 },
  { id: 'ps-11', title: 'ПС-07', position: [53.742, 27.423], tone: 'warning', status: 'unstable', voltage: '9.8 кВ', load: 67 },
  { id: 'ps-12', title: 'ПС-07', position: [53.761, 27.723], tone: 'warning', status: 'unstable', voltage: '9.9 кВ', load: 64 },
]

export const substationSummary = {
  total: 12,
  online: 7,
  alarm: 2,
  unstable: 2,
  disabled: 1,
  activeLines: '11 / 13',
}

export const substationStatusLabels = {
  online: 'В сети',
  unstable: 'Нестабильно',
  alarm: 'Авария',
} as const
