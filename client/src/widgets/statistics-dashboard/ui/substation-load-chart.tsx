import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  type ChartData,
  type ChartOptions,
  Tooltip,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { substationLoadData } from '../model/statistics-data'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

const chartData: ChartData<'bar'> = {
  labels: substationLoadData.map((item) => item.name),
  datasets: [
    {
      data: substationLoadData.map((item) => item.load),
      backgroundColor: '#0b7fb3',
      borderRadius: 0,
      borderSkipped: false,
      barThickness: 86,
      maxBarThickness: 86,
    },
  ],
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
          return `${context.parsed.y}%`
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
      min: 0,
      max: 100,
      ticks: {
        stepSize: 25,
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
      grid: { color: '#edf2f7' },
      border: { color: '#cbd5e1' },
    },
  },
}

export function SubstationLoadChart() {
  return (
    <section className="statistics-panel statistics-half-panel">
      <h2>Нагрузка по подстанциям</h2>
      <div className="statistics-substation-chart">
        <Bar data={chartData} options={chartOptions} />
      </div>
    </section>
  )
}
