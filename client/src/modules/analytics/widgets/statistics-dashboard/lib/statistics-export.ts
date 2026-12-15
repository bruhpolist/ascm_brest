import type { ReportTelemetry } from '../model/report-analytics'
import { exportRowsToCsv, exportRowsToExcel, type ExportRow } from '../../../../../shared/lib/export-table'
import type { ExportFormat } from '../../../../../shared/ui/export-format-modal'
import type { AiStatisticsAnalysis } from '../model/statistics-data'

export function exportStatisticsOverview(format: ExportFormat = 'csv', analysis?: AiStatisticsAnalysis | null) {
  const rows: ExportRow[] = [
    ...Object.entries(analysis?.summary ?? {}).map(([Показатель, Значение]) => ({ Раздел: 'Сводка', Показатель, Значение: String(Значение) })),
    ...(analysis?.loadForecast?.series ?? []).map(point => ({ Раздел: 'Прогноз', Показатель: point.time, Значение: point.actual, Прогноз: point.forecast })),
    ...(analysis?.risks?.recommendations ?? []).map(Значение => ({ Раздел: 'Рекомендации ИИ', Показатель: '', Значение })),
  ]
  if (format === 'excel') exportRowsToExcel('statistics-overview.xls', rows)
  else exportRowsToCsv('statistics-overview.csv', rows)
}

export function exportTelemetryData(format: ExportFormat = 'csv', telemetry?: ReportTelemetry) {
  const rows: ExportRow[] = (telemetry?.devices ?? []).map(device => {
    const assessment = telemetry?.deviceAnalyses.find(item => item.inventoryNumber === device.inventoryNumber)
    return { 'Дата отчёта': telemetry?.reportDate ?? '', Прибор: device.inventoryNumber, Название: device.deviceName,
      Подстанция: device.substationCode, Ток: device.current, Напряжение: device.voltage, Мощность: device.power,
      Температура: device.temperature, Статус: device.deviceStatus, 'Дополнительные метрики': JSON.stringify(device.metrics),
      'Оценка ИИ': assessment?.assessment ?? 'Нет оценки', 'Рекомендации ИИ': assessment?.recommendations.join('; ') ?? '',
      'Прогноз мощности на сутки': assessment?.forecast.powerDay ?? '', 'Прогноз температуры на сутки': assessment?.forecast.temperatureDay ?? '',
    }
  })
  if (format === 'excel') exportRowsToExcel('equipment-report.xls', rows)
  else exportRowsToCsv('equipment-report.csv', rows)
}
