import { useLoadForecast } from '../../model/report-analytics'
import { useMemo, useState } from 'react'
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
import {
  loadForecastPeriods,
  type AiStatisticsAnalysis,
  type LoadForecastPeriod,
} from '../../model/statistics-data'
import { LoadForecastInsight } from './load-forecast-insight'

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Filler, Tooltip, Legend)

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
      align: 'start',
      position: 'bottom',
      labels: {
        boxHeight: 8,
        boxWidth: 14,
        color: '#4b5563',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 14 },
        padding: 18,
        usePointStyle: true,
      },
    },
    tooltip: {
      backgroundColor: '#fff',
      borderColor: '#d1d5db',
      borderWidth: 1,
      bodyColor: '#1f2937',
      displayColors: false,
      titleColor: '#111827',
      callbacks: {
        label(context) {
          return `${context.dataset.label}: ${context.parsed.y} МВт`
        },
      },
    },
  },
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
      beginAtZero: true,
      min: 0,
      border: { color: '#e5e7eb' },
      grid: { color: '#edf2f7' },
      ticks: {
        color: '#9ca3af',
        font: { family: 'Inter, Segoe UI, sans-serif', size: 12 },
      },
    },
  },
}

type ForecastChartProps = { analysis?: AiStatisticsAnalysis | null }

export function LoadForecastChartWidget({ analysis }: ForecastChartProps) {
  const { forecast, demoHourly } = useLoadForecast(analysis)
  const { insight, periodSeries, series: aiSeries, periodSources } = forecast ?? {}
  const [activePeriod, setActivePeriod] = useState<LoadForecastPeriod>('hour')
  const selectedAiSeries = periodSeries?.[activePeriod]?.length
    ? periodSeries[activePeriod]
    : activePeriod === 'day' && aiSeries?.length ? aiSeries : undefined
  const series = selectedAiSeries?.length
    ? selectedAiSeries.map((item) => ({
      actual: item.actual,
      forecast: item.forecast ?? null,
      label: item.time,
    }))
    : []

  const chartData = useMemo<ChartData<'line'>>(
    () => ({
      labels: series.map((item) => item.label),
      datasets: [
        {
          label: 'Отчётные данные (МВт)',
          data: series.map((item) => item.actual ?? null),
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.18)',
          borderWidth: 2,
          fill: true,
          spanGaps: true,
          segment: {
            borderDash: ({ p0, p1 }) => p0.skip || p1.skip ? [5, 5] : undefined,
          },
          pointHoverRadius: 4,
          pointRadius: 2,
          tension: 0,
        },
        {
          label: periodSources?.[activePeriod] === 'ai' ? 'Прогноз ИИ (МВт)' : 'Оценочный прогноз (МВт)',
          data: series.map((item) => item.forecast),
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34, 197, 94, 0.08)',
          borderDash: [6, 6],
          borderWidth: 2,
          fill: false,
          pointHoverRadius: 4,
          pointRadius: 2,
          tension: 0,
        },
      ],
    }),
    [series, periodSources, activePeriod],
  )

  return (
    <section className="load-forecast-graph motion-section">
      <header className="load-forecast-graph__header">
        <h2>Общая нагрузка системы</h2>
        <div className="load-forecast-graph__tabs" aria-label="Период прогноза">
          {loadForecastPeriods.map((period) => (
            <button
              className={
                period.id === activePeriod
                  ? 'load-forecast-graph__tab load-forecast-graph__tab--active'
                  : 'load-forecast-graph__tab'
              }
              key={period.id}
              onClick={() => setActivePeriod(period.id)}
              type="button"
            >
              {period.label}
            </button>
          ))}
        </div>
      </header>

      {!series.length && <p>Прогноз ещё не получен. Запустите анализ отчётных данных.</p>}
      <div className="load-forecast-graph__canvas">
        <Line data={chartData} options={chartOptions} />
      </div>

      <p className="load-forecast-graph__source">
        {demoHourly ? 'Почасовые данные — тестовые.' : 'Дневные значения взяты из отчётов.'}
      </p>

      <LoadForecastInsight insight={insight} />
    </section>
  )
}
