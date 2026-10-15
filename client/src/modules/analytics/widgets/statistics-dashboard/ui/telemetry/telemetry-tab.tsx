import { Download } from 'lucide-react'
import { useState } from 'react'
import { ExportFormatModal, type ExportFormat } from '../../../../../../shared/ui/export-format-modal'
import { exportTelemetryData } from '../../lib/statistics-export'
import { telemetryMetrics } from '../../model/statistics-data'
import { TelemetryDevicesTable } from './telemetry-devices-table'
import { TelemetryEquipmentSection } from './telemetry-equipment-section'
import { TelemetryHistoryChart } from './telemetry-history-chart'
import { TelemetryMetricCard } from './telemetry-metric-card'

export function TelemetryTab() {
  const [isExportModalOpen, setExportModalOpen] = useState(false)

  function handleExport(format: ExportFormat) {
    exportTelemetryData(format)
    setExportModalOpen(false)
  }

  return (
    <section className="telemetry-tab motion-section" aria-label="Телеметрия">
      <header className="telemetry-page-header">
        <div>
          <h1>Телеметрия в реальном времени</h1>
          <p>Демонстрационные показатели оборудования</p>
        </div>

        <div className="telemetry-page-header__actions">
          <button className="telemetry-page-header__live" type="button">
            <span />
            Демо
          </button>
          <button className="telemetry-tab__refresh-button" onClick={() => setExportModalOpen(true)} type="button">
            <Download aria-hidden="true" size={16} strokeWidth={2} />
            Экспорт данных
          </button>
        </div>
      </header>

      <ExportFormatModal
        description="Скачать телеметрию, параметры устройств, фидеры и историю показателей."
        isOpen={isExportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onSelect={handleExport}
      />

      <p>Демонстрационные показатели: пока не связаны с MQTT. Экспорт содержит демонстрационные данные.</p>
      <div className="telemetry-metrics-grid">
        {telemetryMetrics.map((metric) => (
          <TelemetryMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <TelemetryHistoryChart />
      <TelemetryDevicesTable />
      <TelemetryEquipmentSection />
    </section>
  )
}
