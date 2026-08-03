export type DeviceAvailability = 'online' | 'offline'

export type ManagedDevice = {
  id: string
  substationName: string
  physicalAddress: string
  ipAddress: string
  port: string
  protocol: 'Modbus TCP' | 'МЭК-104'
  availability: DeviceAvailability
  lastActivity: string
}

export const managedDevices: ManagedDevice[] = [
  {
    id: 'ps-03',
    substationName: 'ПС-03',
    physicalAddress: 'ул. Московская, 154',
    ipAddress: '10.10.1.15',
    port: '502',
    protocol: 'Modbus TCP',
    availability: 'online',
    lastActivity: '27.02.2026 10:23',
  },
  {
    id: 'ps-07',
    substationName: 'ПС-07',
    physicalAddress: 'пр. Ленина, 89',
    ipAddress: '10.10.1.22',
    port: '22',
    protocol: 'МЭК-104',
    availability: 'online',
    lastActivity: '27.02.2026 10:20',
  },
  {
    id: 'ps-12',
    substationName: 'ПС-12',
    physicalAddress: 'ул. Рабочая, 45',
    ipAddress: '10.10.2.08',
    port: '502',
    protocol: 'Modbus TCP',
    availability: 'offline',
    lastActivity: '26.02.2026 18:45',
  },
  {
    id: 'ps-15',
    substationName: 'ПС-15',
    physicalAddress: 'ул. Промышленная, 201',
    ipAddress: '10.10.2.14',
    port: '161',
    protocol: 'МЭК-104',
    availability: 'online',
    lastActivity: '27.02.2026 10:22',
  },
  {
    id: 'ps-18',
    substationName: 'ПС-18',
    physicalAddress: 'ул. Заводская, 76',
    ipAddress: '10.10.3.05',
    port: '502',
    protocol: 'Modbus TCP',
    availability: 'offline',
    lastActivity: '27.02.2026 09:15',
  },
  {
    id: 'ps-22',
    substationName: 'ПС-22',
    physicalAddress: 'ул. Советская, 112',
    ipAddress: '10.10.3.18',
    port: '22',
    protocol: 'МЭК-104',
    availability: 'online',
    lastActivity: '27.02.2026 10:21',
  },
  {
    id: 'ps-25',
    substationName: 'ПС-25',
    physicalAddress: 'пр. Победы, 33',
    ipAddress: '10.10.4.09',
    port: '502',
    protocol: 'Modbus TCP',
    availability: 'online',
    lastActivity: '27.02.2026 10:24',
  },
  {
    id: 'ps-29',
    substationName: 'ПС-29',
    physicalAddress: 'ул. Индустриальная, 5',
    ipAddress: '10.10.4.21',
    port: '443',
    protocol: 'МЭК-104',
    availability: 'offline',
    lastActivity: '26.02.2026 22:30',
  },
]
