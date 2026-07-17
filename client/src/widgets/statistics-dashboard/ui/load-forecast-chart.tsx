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
import { loadForecastData } from '../model/statistics-data'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Filler, Tooltip, Legend)

const labels = loadForecastData.map((item) => item.time)

const chartData: ChartData<'line'> = {
  labels,
  datasets: [
    {
      label: 'Фактическая нагрузка',
      data: loadForecastData.map((item) => item.actual),
      borderColor: '#3b82f6',
      backgroundColor: 'rgba(59, 130, 246, 0.22)',
      pointRadius: 0,
      pointHoverRadius: 4,
      borderWidth: 2,
      fill: true,
      tension: 0.42,
    },
    {
      label: 'Прогноз',
      data: loadForecastData.map((item) => item.forecast),
      borderColor: '#20c997',
      backgroundColor: 'rgba(32, 201, 151, 0.08)',
      borderDash: [5, 6],
      pointRadius: 0,
      pointHoverRadius: 4,
      borderWidth: 2,
      fill: false,
      tension: 0.42,
    },
  ],
}

const chartOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  animation: {
    duration: 1000,
    easing: 'easeOutQuart',
  },
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        boxHeight: 8,
        boxWidth: 14,
        color: '#3b82f6',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 14 },
        padding: 16,
        usePointStyle: true,
      },
    },
    tooltip: {
      backgroundColor: '#fff',
      borderColor: '#64748b',
      borderWidth: 1,
      bodyColor: '#2563eb',
      displayColors: false,
      titleColor: '#111827',
      callbacks: {
        label(context) {
          return `${context.dataset.label}: ${context.parsed.y}`
        },
      },
    },
  },
  scales: {
    x: {
      grid: { color: '#edf2f7' },
      border: { color: '#cbd5e1' },
      ticks: {
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
    },
    y: {
      min: 0,
      max: 6000,
      ticks: {
        stepSize: 1500,
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
      grid: { color: '#edf2f7' },
      border: { color: '#cbd5e1' },
    },
  },
}

export function LoadForecastChart() {
  return (
    <section className="statistics-panel statistics-load-forecast">
      <header className="statistics-panel__header">
        <div>
          <h2>Нагрузка и прогноз (24ч)</h2>
          <p>Текущая нагрузка и прогноз</p>
        </div>

        <div className="statistics-periods" aria-label="Период графика">
          {['День', 'Неделя', 'Месяц'].map((period) => (
            <button
              className={period === 'День' ? 'statistics-periods__button statistics-periods__button--active' : 'statistics-periods__button'}
              key={period}
              type="button"
            >
              {period}
            </button>
          ))}
        </div>
      </header>

      <div className="statistics-load-forecast__canvas">
        <Line data={chartData} options={chartOptions} />
      </div>
    </section>
  )
}
