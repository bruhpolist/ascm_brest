import { useLoadForecast } from '../model/report-analytics'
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
import { useMemo, useState } from 'react'
import { Line } from 'react-chartjs-2'
import { type AiStatisticsAnalysis } from '../model/statistics-data'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Filler, Tooltip, Legend)

type ForecastChartProps = { analysis?: AiStatisticsAnalysis | null }

type OverviewPeriod = 'day' | 'week' | 'month'

const overviewPeriods: Array<{ id: OverviewPeriod; label: string; title: string }> = [
  { id: 'day', label: 'День', title: 'Нагрузка и прогноз (24ч)' },
  { id: 'week', label: 'Неделя', title: 'Нагрузка и прогноз (7 дней)' },
  { id: 'month', label: 'Месяц', title: 'Нагрузка и прогноз (30 дней)' },
]

const chartOptions: ChartOptions<'line'> = {
  interaction: { mode: 'index', intersect: false },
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

export function LoadForecastChart({ analysis }: ForecastChartProps) {
  const { forecast, demoHourly } = useLoadForecast(analysis)
  const { periodSeries, series, periodSources } = forecast ?? {}
  const [activePeriod, setActivePeriod] = useState<OverviewPeriod>('day')
  const selectedPeriod = overviewPeriods.find((period) => period.id === activePeriod) ?? overviewPeriods[0]
  const selectedSeries = periodSeries?.[activePeriod]
  const preparedSeries = selectedSeries?.length
    ? selectedSeries
    : activePeriod === 'day' && series?.length ? series : []
  const chartData = useMemo<ChartData<'line'>>(() => ({
    datasets: [
      {
        backgroundColor: 'rgba(59, 130, 246, 0.22)',
        borderColor: '#3b82f6',
        borderWidth: 2,
        data: preparedSeries.map((item) => item.actual ?? null),
        fill: true,
        spanGaps: true,
        segment: {
          borderDash: ({ p0, p1 }) => p0.skip || p1.skip ? [5, 5] : undefined,
        },
        label: 'Отчётные данные',
        pointHoverRadius: 4,
        pointRadius: 2,
        tension: 0,
      },
      {
        backgroundColor: 'rgba(32, 201, 151, 0.08)',
        borderColor: '#20c997',
        borderDash: [5, 6],
        borderWidth: 2,
        data: preparedSeries.map((item) => item.forecast ?? null),
        fill: false,
        label: periodSources?.[activePeriod] === 'ai' ? 'Прогноз ИИ' : 'Оценочный прогноз',
        pointHoverRadius: 4,
        pointRadius: 2,
        tension: 0,
      },
    ],
    labels: preparedSeries.map((item) => item.time),
  }), [preparedSeries, periodSources, activePeriod])

  return (
    <section className="statistics-panel statistics-load-forecast">
      <header className="statistics-panel__header">
        <div>
          <h2>{selectedPeriod.title}</h2>
          <p>{demoHourly && activePeriod === 'day' ? 'Почасовые данные — тестовые, МВт' : 'Нагрузка по отчётам, МВт'}</p>
        </div>

        <div className="statistics-periods" aria-label="Период графика">
          {overviewPeriods.map((period) => (
            <button
              aria-pressed={period.id === activePeriod}
              className={period.id === activePeriod ? 'statistics-periods__button statistics-periods__button--active' : 'statistics-periods__button'}
              key={period.id}
              onClick={() => setActivePeriod(period.id)}
              type="button"
            >
              {period.label}
            </button>
          ))}
        </div>
      </header>

      {!preparedSeries.length && <p>Анализ ещё не получен.</p>}
      <div className="statistics-load-forecast__canvas">
        <Line data={chartData} options={chartOptions} />
      </div>
    </section>
  )
}
