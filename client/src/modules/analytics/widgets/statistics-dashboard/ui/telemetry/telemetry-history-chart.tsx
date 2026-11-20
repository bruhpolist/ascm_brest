import { FloatingMenu } from '../../../../../../shared/ui/floating-menu'
import { useMemo, useRef, useState } from 'react'
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  type ChartData,
  type ChartOptions,
  Tooltip,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import { telemetryDevices, telemetryHistory } from '../../model/statistics-data'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend)

const chartOptions: ChartOptions<'line'> = {
  animation: {
    duration: 800,
    easing: 'easeOutQuart',
  },
  interaction: {
    intersect: false,
    mode: 'index',
  },
  maintainAspectRatio: false,
  plugins: {
    legend: {
      align: 'center',
      position: 'bottom',
      labels: {
        boxHeight: 8,
        boxWidth: 14,
        color: '#4b5563',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
        padding: 18,
        usePointStyle: true,
      },
    },
    tooltip: {
      bodyColor: '#111827',
      bodyFont: { family: 'Open Sans, Inter, Segoe UI, sans-serif', size: 14 },
      bodySpacing: 12,
      backgroundColor: '#fff',
      borderColor: '#94a3b8',
      borderWidth: 1,
      callbacks: {
        label(context) {
          const label = context.dataset.label ?? ''
          const value = context.formattedValue

          if (label === 'Ток (А)') return `Ток (А): ${value}`
          if (label === 'Напряжение (В)') return `Напряжение (В): ${value}`
          return `Температура: ${value}`
        },
      },
      caretPadding: 10,
      cornerRadius: 0,
      displayColors: true,
      padding: {
        bottom: 14,
        left: 12,
        right: 12,
        top: 14,
      },
      titleColor: '#111827',
      titleFont: { family: 'Open Sans, Inter, Segoe UI, sans-serif', size: 14, weight: 'normal' },
      titleMarginBottom: 14,
      usePointStyle: true,
    },
  },
  responsive: true,
  scales: {
    x: {
      border: { color: '#e5e7eb' },
      grid: { color: '#edf2f7' },
      ticks: {
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
    },
    y: {
      border: { color: '#e5e7eb' },
      grid: { color: '#edf2f7' },
      ticks: {
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
    },
  },
}

export function TelemetryHistoryChart() {
  const [selectedDeviceId, setSelectedDeviceId] = useState(telemetryDevices[0].id)
  const [isSelectOpen, setSelectOpen] = useState(false)
  const selectRef = useRef<HTMLDivElement>(null)
  const points = telemetryHistory[selectedDeviceId] ?? telemetryHistory[telemetryDevices[0].id]
  const selectedDevice = telemetryDevices.find((device) => device.id === selectedDeviceId) ?? telemetryDevices[0]

  const chartData = useMemo<ChartData<'line'>>(
    () => ({
      datasets: [
        {
          borderColor: '#2563eb',
          borderWidth: 2,
          backgroundColor: '#2563eb',
          data: points.map((point) => point.current),
          label: 'Ток (А)',
          pointBackgroundColor: '#fff',
          pointBorderColor: '#2563eb',
          pointBorderWidth: 2,
          pointHoverBackgroundColor: '#fff',
          pointHoverBorderColor: '#2563eb',
          pointHoverRadius: 5,
          pointRadius: 3,
          tension: 0.35,
        },
        {
          borderColor: '#16a34a',
          borderWidth: 2,
          backgroundColor: '#16a34a',
          data: points.map((point) => point.voltage),
          label: 'Напряжение (В)',
          pointBackgroundColor: '#fff',
          pointBorderColor: '#16a34a',
          pointBorderWidth: 2,
          pointHoverBackgroundColor: '#fff',
          pointHoverBorderColor: '#16a34a',
          pointHoverRadius: 5,
          pointRadius: 3,
          tension: 0.35,
        },
        {
          borderColor: '#f97316',
          borderWidth: 2,
          backgroundColor: '#f97316',
          data: points.map((point) => point.temperature),
          label: 'Температура (°C)',
          pointBackgroundColor: '#fff',
          pointBorderColor: '#f97316',
          pointBorderWidth: 2,
          pointHoverBackgroundColor: '#fff',
          pointHoverBorderColor: '#f97316',
          pointHoverRadius: 5,
          pointRadius: 3,
          tension: 0.35,
        },
      ],
      labels: points.map((point) => point.label),
    }),
    [points],
  )

  return (
    <section className="telemetry-chart-section">
      <header>
        <div>
          <h2>История параметров ({selectedDevice.name})</h2>
        </div>

        <div className="telemetry-device-select" ref={selectRef}>
          <button
            aria-expanded={isSelectOpen}
            aria-haspopup="listbox"
            className="telemetry-device-select__button"
            onBlur={(event) => {
              if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
                setSelectOpen(false)
              }
            }}
            onClick={() => setSelectOpen((currentValue) => !currentValue)}
            type="button"
          >
            {selectedDevice.name}
            <span aria-hidden="true" />
          </button>

          {isSelectOpen ? (
            <FloatingMenu open={isSelectOpen} anchorRef={selectRef} onClose={() => setSelectOpen(false)} className="telemetry-device-select__menu" role="listbox" label="Устройство телеметрии">
              {telemetryDevices.map((device) => (
                <button
                  aria-selected={device.id === selectedDeviceId}
                  className={device.id === selectedDeviceId ? 'telemetry-device-select__option telemetry-device-select__option--active' : 'telemetry-device-select__option'}
                  key={device.id}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setSelectedDeviceId(device.id)
                    setSelectOpen(false)
                  }}
                  role="option"
                  type="button"
                >
                  {device.name}
                </button>
              ))}
            </FloatingMenu>
          ) : null}
        </div>
      </header>

      <div className="telemetry-chart-section__canvas">
        <Line data={chartData} options={chartOptions} />
      </div>
    </section>
  )
}
