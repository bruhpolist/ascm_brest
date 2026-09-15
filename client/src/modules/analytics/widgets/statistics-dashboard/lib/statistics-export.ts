import { exportRowsToCsv, exportRowsToExcel, type ExportRow } from '../../../../../shared/lib/export-table'
import type { ExportFormat } from '../../../../../shared/ui/export-format-modal'
import {
  feederStatusLabels,
  feeders,
  loadForecastData,
  statSummaryCards,
  substationLoadData,
  telemetryDevices,
  telemetryEquipmentCards,
  telemetryFeeders,
  telemetryHistory,
  telemetryMetrics,
  type TelemetryDeviceStatus,
  type TelemetryFeederStatus,
} from '../model/statistics-data'

const telemetryStatusLabels: Record<TelemetryDeviceStatus | TelemetryFeederStatus, string> = {
  critical: 'Критично',
  normal: 'Норма',
  offline: 'Оффлайн',
  online: 'Онлайн',
  warning: 'Внимание',
}

export function exportStatisticsOverview(format: ExportFormat = 'csv') {
  const rows: ExportRow[] = [
    ...statSummaryCards.map((card) => ({
      Раздел: 'Сводка',
      Показатель: card.title,
      Значение: `${card.valueText}${card.unit ? ` ${card.unit}` : ''}`,
      Детали: card.hint,
    })),
    ...loadForecastData.map((point) => ({
      Раздел: 'Прогноз нагрузки',
      Показатель: point.time,
      Значение: point.actual,
      Детали: `Прогноз: ${point.forecast}`,
    })),
    ...substationLoadData.map((substation) => ({
      Раздел: 'Нагрузка подстанций',
      Показатель: substation.name,
      Значение: substation.load,
      Детали: '%',
    })),
    ...feeders.map((feeder) => ({
      Раздел: 'Фидеры',
      Показатель: feeder.id,
      Значение: `${feeder.current} А`,
      Детали: `${feeder.temperature} °C, ${feederStatusLabels[feeder.status]}`,
    })),
  ]

  if (format === 'excel') {
    exportRowsToExcel('statistics-overview.xls', rows)
    return
  }

  exportRowsToCsv('statistics-overview.csv', rows)
}

export function exportTelemetryData(format: ExportFormat = 'csv') {
  const rows: ExportRow[] = [
    ...telemetryMetrics.map((metric) => ({
      Раздел: 'Сводка телеметрии',
      Объект: metric.label,
      Параметр: 'Значение',
      Значение: metric.value,
      Статус: metric.tone,
      Время: '',
    })),
    ...telemetryFeeders.map((feeder) => ({
      Раздел: 'Фидеры',
      Объект: feeder.id,
      Параметр: 'Текущие параметры',
      Значение: `Ток ${feeder.current} А; напряжение ${feeder.voltage} В; мощность ${feeder.power} МВт; температура ${feeder.temperature}; частота ${feeder.frequency} Гц`,
      Статус: telemetryStatusLabels[feeder.status],
      Время: '',
    })),
    ...telemetryDevices.map((device) => ({
      Раздел: 'Устройства',
      Объект: `${device.name} (${device.substation})`,
      Параметр: device.type,
      Значение: `Напряжение ${device.voltage}; ток ${device.current}; температура ${device.temperature}; нагрузка ${device.load}; КПД ${device.efficiency}`,
      Статус: telemetryStatusLabels[device.status],
      Время: device.lastUpdate,
    })),
    ...Object.entries(telemetryHistory).flatMap(([deviceId, points]) => points.map((point) => ({
      Раздел: 'История',
      Объект: deviceId,
      Параметр: 'Срез телеметрии',
      Значение: `Напряжение ${point.voltage}; ток ${point.current}; температура ${point.temperature}; нагрузка ${point.load}`,
      Статус: '',
      Время: point.label,
    }))),
    ...telemetryEquipmentCards.flatMap((equipment) => equipment.parameters.map((parameter) => ({
      Раздел: 'Оборудование',
      Объект: `${equipment.name} (${equipment.location})`,
      Параметр: parameter.label,
      Значение: parameter.value,
      Статус: equipment.status ? telemetryStatusLabels[equipment.status] : '',
      Время: equipment.lastUpdate,
    }))),
  ]

  if (format === 'excel') {
    exportRowsToExcel('telemetry-data.xls', rows)
    return
  }

  exportRowsToCsv('telemetry-data.csv', rows)
}
