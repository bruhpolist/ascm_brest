import { useState } from 'react'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Legend, Tooltip } from 'chart.js'
import { Line } from 'react-chartjs-2'
import type { ReportTelemetry } from '../../model/report-analytics'
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Legend, Tooltip)

export function TelemetryHistoryChart({ telemetry }: { telemetry?: ReportTelemetry }) {
  const [selected, setSelected] = useState('')
  const devices = telemetry?.devices ?? []
  const id = devices.some(device => device.inventoryNumber === selected) ? selected : devices[0]?.inventoryNumber
  const history = [...(telemetry?.history ?? [])].reverse()
  return <section className="telemetry-chart-section">
    <header><h2>История параметров по ежедневным отчётам</h2>
      <select aria-label="Прибор для истории параметров" value={id ?? ''} onChange={event => setSelected(event.target.value)}>
        {devices.map(device => <option key={device.inventoryNumber} value={device.inventoryNumber}>{device.deviceName} · {device.substationCode} · {device.inventoryNumber}</option>)}
      </select>
    </header>
    {!devices.length ? <p>Нет отчётных данных.</p> : <div className="telemetry-chart-section__canvas"><Line options={{ responsive: true, maintainAspectRatio: false, spanGaps: false }} data={{
      labels: history.map(point => point.reportDate), datasets: ([['current', 'Ток (А)', '#2563eb'], ['voltage', 'Напряжение (В)', '#16a34a'], ['temperature', 'Температура (°C)', '#f97316']] as const).map(([key, label, borderColor]) => ({
        label, borderColor, data: history.map(point => point.devices.find(device => device.inventoryNumber === id)?.[key] ?? null),
      })),
    }} /></div>}
  </section>
}
