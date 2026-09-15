import { useMemo } from 'react'
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  type ChartData,
  type ChartOptions,
  Tooltip,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import type { WeatherForecastPoint } from '../../api/open-meteo'
import type { AiStatisticsAnalysis } from '../../model/statistics-data'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Filler, Tooltip, Legend)

type WeatherLoadChartProps = {
  forecast: WeatherForecastPoint[]
  loadSeries?: NonNullable<NonNullable<AiStatisticsAnalysis['loadForecast']>['periodSeries']>['day']
}

const chartOptions: ChartOptions<'line'> = {
  animation: {
    duration: 1000,
    easing: 'easeOutQuart',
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
      backgroundColor: '#fff',
      borderColor: '#d1d5db',
      borderWidth: 1,
      bodyColor: '#1f2937',
      callbacks: {
        label(context) {
          const unit = context.dataset.yAxisID === 'temperature' ? '°C' : ' МВт'
          return `${context.dataset.label}: ${context.parsed.y}${unit}`
        },
      },
      displayColors: false,
      titleColor: '#111827',
    },
  },
  responsive: true,
  scales: {
    load: {
      beginAtZero: true,
      border: { color: '#e5e7eb' },
      grid: { drawOnChartArea: false },
      min: 0,
      position: 'right',
      ticks: {
        callback(value) {
          return `${value}`
        },
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
      title: {
        color: '#6b7280',
        display: true,
        text: 'МВт',
      },
    },
    temperature: {
      border: { color: '#e5e7eb' },
      grid: { color: '#edf2f7' },
      position: 'left',
      ticks: {
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
        stepSize: 8,
      },
      title: {
        color: '#6b7280',
        display: true,
        text: '°C',
      },
    },
    x: {
      border: { color: '#e5e7eb' },
      grid: { color: '#edf2f7' },
      ticks: {
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
    },
  },
}

export function WeatherLoadChart({ forecast, loadSeries }: WeatherLoadChartProps) {
  const preparedLoadSeries = forecast.map((_item, index) => {
    if (!loadSeries?.length) return null
    const sourceIndex = Math.round((index / Math.max(1, forecast.length - 1)) * (loadSeries.length - 1))
    return loadSeries[sourceIndex]?.forecast ?? null
  })
  const chartData = useMemo<ChartData<'line'>>(
    () => ({
      datasets: [
        {
          backgroundColor: 'rgba(255, 128, 0, 0.1)',
          borderColor: '#ff8000',
          borderWidth: 2,
          data: forecast.map((item) => item.temperature),
          fill: false,
          label: 'Температура (°C)',
          pointHoverRadius: 4,
          pointRadius: 0,
          tension: 0.35,
          yAxisID: 'temperature',
        },
        {
          backgroundColor: 'rgba(37, 99, 235, 0.12)',
          borderColor: '#2563eb',
          borderWidth: 2,
          data: preparedLoadSeries,
          fill: true,
          label: 'Прогноз нагрузки (МВт)',
          pointHoverRadius: 4,
          pointRadius: 0,
          tension: 0.35,
          yAxisID: 'load',
        },
      ],
      labels: forecast.map((item) => item.label),
    }),
    [forecast, preparedLoadSeries],
  )

  return (
    <section className="weather-load-chart">
      <h2>Температура и нагрузка (прогноз)</h2>
      <div className="weather-load-chart__canvas">
        <Line data={chartData} options={chartOptions} />
      </div>
    </section>
  )
}
