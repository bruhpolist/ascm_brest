export type DeviceAvailability = 'online' | 'offline'

export type DeviceProtocol =
  | 'Modbus RTU'
  | 'Modbus TCP'
  | 'KNX (KNXnet/IP или через KNX интерфейс)'
  | 'BACnet-IP (BACnet over UDP/IP)'
  | 'SNMP (v2c, v3)'
  | 'MQTT (Подписка на топики для сбора данных с IoT устройств/платформ)'
  | 'OPC UA Client'
  | 'МЭК 60870-5-104'

export const deviceProtocolOptions: Array<{ label: string; value: DeviceProtocol }> = [
  { label: 'Modbus RTU', value: 'Modbus RTU' },
  { label: 'Modbus TCP', value: 'Modbus TCP' },
  { label: 'KNX (KNXnet/IP или через KNX интерфейс)', value: 'KNX (KNXnet/IP или через KNX интерфейс)' },
  { label: 'BACnet-IP (BACnet over UDP/IP)', value: 'BACnet-IP (BACnet over UDP/IP)' },
  { label: 'SNMP (v2c, v3)', value: 'SNMP (v2c, v3)' },
  {
    label: 'MQTT (Подписка на топики для сбора данных с IoT устройств/платформ)',
    value: 'MQTT (Подписка на топики для сбора данных с IoT устройств/платформ)',
  },
  { label: 'OPC UA Client', value: 'OPC UA Client' },
  { label: 'МЭК 60870-5-104', value: 'МЭК 60870-5-104' },
]

export type ManagedDevice = {
  id: string
  substationName: string
  physicalAddress: string
  ipAddress: string
  port: string
  protocol: DeviceProtocol
  availability: DeviceAvailability
  lastActivity: string
}

const tractionSubstations = Array.from({ length: 8 }, (_, index) => index + 1)
const tractionDeviceCatalog = [
  { code: 'mv-1', label: 'МВ 1', protocol: 'Modbus RTU' },
  { code: 'mv-2', label: 'МВ 2', protocol: 'Modbus RTU' },
  { code: 'mv-3', label: 'МВ 3', protocol: 'Modbus TCP' },
  { code: 'mv-kv-1', label: 'МВ КВ 1', protocol: 'МЭК 60870-5-104' },
  { code: 'lv-1', label: 'ЛВ 1', protocol: 'МЭК 60870-5-104' },
  { code: 'lv-2', label: 'ЛВ 2', protocol: 'МЭК 60870-5-104' },
  { code: 'zv', label: 'ЗВ', protocol: 'OPC UA Client' },
  { code: 'pzsh', label: 'ПЗШ', protocol: 'Modbus TCP' },
  { code: 'a-1', label: 'А 1', protocol: 'SNMP (v2c, v3)' },
] satisfies Array<{ code: string; label: string; protocol: DeviceProtocol }>

export const managedDevices: ManagedDevice[] = tractionSubstations.flatMap((substationNumber) => (
  tractionDeviceCatalog.map((device, deviceIndex) => ({
    availability: [3, 6].includes(substationNumber) && deviceIndex % 4 === 0 ? 'offline' : 'online',
    id: `tp-${substationNumber}-${device.code}`,
    ipAddress: `10.10.${substationNumber}.${20 + deviceIndex}`,
    lastActivity: deviceIndex % 4 === 0 ? '27.02.2026 09:45' : '27.02.2026 10:24',
    physicalAddress: `Тяговая подстанция №${substationNumber}`,
    port: device.protocol === 'МЭК 60870-5-104' ? '2404' : device.protocol === 'OPC UA Client' ? '4840' : '502',
    protocol: device.protocol,
    substationName: `ТП №${substationNumber} · ${device.label}`,
  }))
))
