import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  type ChartOptions,
  Legend,
  LinearScale,
  type TooltipItem,
  Tooltip,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const chartData = {
  labels: ['0ч', '2ч', '4ч', '6ч', '8ч', '10ч', '12ч', '14ч', '16ч', '18ч', '20ч', '22ч'],
  datasets: [
    {
      data: [12, 22, 35, 48, 50, 38, 28, 42, 55, 52, 38, 22],
      backgroundColor: '#4c8ef7',
      borderRadius: 8,
      borderSkipped: false,
      barThickness: 24,
      maxBarThickness: 24,
    },
  ],
}

const chartOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  animation: {
    duration: 900,
    easing: 'easeOutQuart',
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      displayColors: false,
      backgroundColor: '#0f172a',
      callbacks: {
        label(context: TooltipItem<'bar'>) {
          return `${context.parsed.y ?? 0}м`
        },
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: {
        color: '#57606a',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
    },
    y: {
      min: 0,
      max: 60,
      ticks: {
        stepSize: 15,
        color: '#57606a',
        callback(value: string | number) {
          return `${value}м`
        },
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
      grid: {
        color: '#e8edf4',
      },
      border: { display: false },
    },
  },
}

export function LoadChartSection() {
  return (
    <section className="load-chart">
      <div className="load-chart__head">
        <h2>График нагрузки подстанций</h2>
        <span>За 24 часа</span>
      </div>

      <div className="load-chart__canvas">
        <Bar data={chartData} options={chartOptions} />
      </div>
    </section>
  )
}
