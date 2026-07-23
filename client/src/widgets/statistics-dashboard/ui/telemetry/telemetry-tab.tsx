import { RefreshCw } from 'lucide-react'
import { telemetryMetrics } from '../../model/statistics-data'
import { TelemetryDevicesTable } from './telemetry-devices-table'
import { TelemetryEquipmentSection } from './telemetry-equipment-section'
import { TelemetryHistoryChart } from './telemetry-history-chart'
import { TelemetryMetricCard } from './telemetry-metric-card'

export function TelemetryTab() {
  return (
    <section className="telemetry-tab motion-section" aria-label="Телеметрия">
      <header className="telemetry-page-header">
        <div>
          <h1>Телеметрия в реальном времени</h1>
          <p>Обновлено: 14:32:15 • Интервал: 5 сек</p>
        </div>

        <div className="telemetry-page-header__actions">
          <button className="telemetry-page-header__live" type="button">
            <span />
            Live
          </button>
          <button className="telemetry-tab__refresh-button" type="button">
            <RefreshCw aria-hidden="true" size={16} strokeWidth={2} />
            Экспорт данных
          </button>
        </div>
      </header>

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
