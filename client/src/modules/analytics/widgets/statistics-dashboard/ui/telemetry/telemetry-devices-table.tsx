import { displayNumber, isFeeder, type ReportTelemetry } from '../../model/report-analytics'
import { DeviceAnalysis } from './device-analysis'

export function TelemetryDevicesTable({ telemetry }: { telemetry?: ReportTelemetry }) {
  const devices = telemetry?.devices.filter(isFeeder) ?? []
  return (
    <section className="telemetry-table-section">
      <header>
        <h2>Данные по фидерам</h2>
      </header>

      <div className="telemetry-table-section__scroller">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Ток (А)</th>
              <th>Напряжение (В)</th>
              <th>Мощность (МВт)</th>
              <th>Температура (°C)</th>
              <th>Частота (Гц)</th>
              <th>Статус по отчёту</th><th>ИИ-анализ и рекомендации</th>
            </tr>
          </thead>
          <tbody>
            {devices.map(device => <tr key={device.inventoryNumber}>
              <td>{device.deviceName} · {device.substationCode}<br /><small>{device.inventoryNumber}</small></td>
              <td>{displayNumber(device.current)}</td><td>{displayNumber(device.voltage)}</td>
              <td>{displayNumber(device.power)}</td><td>{displayNumber(device.temperature)}</td>
              <td>{String(device.metrics.frequency ?? device.metrics['device-frequency'] ?? 'Нет данных')}</td>
              <td>{device.deviceStatus}</td>
              <td><details><summary>Оценка и прогноз</summary><DeviceAnalysis assessment={telemetry?.deviceAnalyses.find(item => item.inventoryNumber === device.inventoryNumber)} /></details></td>
            </tr>)}
            {!devices.length && <tr><td colSpan={8}>Нет отчётных данных по фидерам.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}
