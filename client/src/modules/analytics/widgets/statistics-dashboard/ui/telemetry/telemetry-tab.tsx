import { Download } from 'lucide-react'
import { useState } from 'react'
import { ExportFormatModal, type ExportFormat } from '../../../../../../shared/ui/export-format-modal'
import { exportTelemetryData } from '../../lib/statistics-export'
import type { AiStatisticsAnalysis } from '../../model/statistics-data'
import { getReportMetrics, useReportTelemetry } from '../../model/report-analytics'
import { TelemetryDevicesTable } from './telemetry-devices-table'
import { TelemetryEquipmentSection } from './telemetry-equipment-section'
import { TelemetryHistoryChart } from './telemetry-history-chart'
import { TelemetryMetricCard } from './telemetry-metric-card'

export function TelemetryTab({ analysis }: { analysis?: AiStatisticsAnalysis | null }) {
  const { telemetry, error } = useReportTelemetry(analysis)
  const [isExportModalOpen, setExportModalOpen] = useState(false)

  function handleExport(format: ExportFormat) {
    exportTelemetryData(format, telemetry)
    setExportModalOpen(false)
  }

  return (
    <section className="telemetry-tab motion-section" aria-label="Телеметрия">
      <header className="telemetry-page-header">
        <div>
          <h1>Показатели оборудования</h1>
          <p>{telemetry?.reportDate ? `По ежедневному отчёту ${telemetry.reportDate}` : 'Загрузка отчётных данных…'}</p>
        </div>

        <div className="telemetry-page-header__actions">
          <button className="telemetry-page-header__live" type="button">
            <span />
            Отчёт
          </button>
          <button className="telemetry-tab__refresh-button" onClick={() => setExportModalOpen(true)} type="button">
            <Download aria-hidden="true" size={16} strokeWidth={2} />
            Экспорт данных
          </button>
        </div>
      </header>

      <ExportFormatModal
        description="Скачать измерения из отчётов, оценки ИИ и рекомендации."
        isOpen={isExportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onSelect={handleExport}
      />

      <p>Измерения взяты из отчётов. Прогнозы и рекомендации ИИ показаны отдельно; это не оперативная телеметрия.</p>
      {error && <p role="alert">{error}</p>}
      <div className="telemetry-metrics-grid">
        {getReportMetrics(telemetry).map((metric) => (
          <TelemetryMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <TelemetryHistoryChart telemetry={telemetry} />
      <TelemetryDevicesTable telemetry={telemetry} />
      <TelemetryEquipmentSection telemetry={telemetry} />
    </section>
  )
}
