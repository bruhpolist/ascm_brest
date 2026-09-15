import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  type ChartData,
  type ChartOptions,
  Tooltip,
} from 'chart.js'
import { useMemo } from 'react'
import { Bar } from 'react-chartjs-2'
import { substationLoadData, type SubstationForecast } from '../model/statistics-data'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

type SubstationLoadChartProps = {
  substations?: SubstationForecast[]
}

const chartOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  animation: {
    duration: 1000,
    easing: 'easeOutQuart',
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      displayColors: false,
      callbacks: {
        label(context) {
          return `${context.parsed.y} МВт`
        },
      },
    },
  },
  scales: {
    x: {
      grid: { color: '#edf2f7' },
      border: { color: '#cbd5e1' },
      ticks: {
        color: '#cbd5e1',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
    },
    y: {
      beginAtZero: true,
      min: 0,
      ticks: {
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
      grid: { color: '#edf2f7' },
      border: { color: '#cbd5e1' },
    },
  },
}

export function SubstationLoadChart({ substations }: SubstationLoadChartProps) {
  const preparedData = substations?.length
    ? substations.slice(0, 8).map((substation) => ({
      load: Number(substation.current) || 0,
      name: substation.name,
    }))
    : substationLoadData
  const chartData = useMemo<ChartData<'bar'>>(() => ({
    datasets: [
      {
        backgroundColor: '#0b7fb3',
        barThickness: 86,
        borderRadius: 0,
        borderSkipped: false,
        data: preparedData.map((item) => item.load),
        maxBarThickness: 86,
      },
    ],
    labels: preparedData.map((item) => item.name),
  }), [preparedData])

  return (
    <section className="statistics-panel statistics-half-panel">
      <h2>Нагрузка по подстанциям</h2>
      <div className="statistics-substation-chart">
        <Bar data={chartData} options={chartOptions} />
      </div>
    </section>
  )
}
