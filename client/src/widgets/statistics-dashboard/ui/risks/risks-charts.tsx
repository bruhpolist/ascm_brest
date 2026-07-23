import { useMemo } from 'react'
import {
  Chart as ChartJS,
  Legend,
  LineElement,
  PointElement,
  RadialLinearScale,
  type ChartData,
  type ChartOptions,
  Tooltip,
} from 'chart.js'
import { Radar } from 'react-chartjs-2'
import { riskDistribution, riskFactors } from '../../model/statistics-data'

ChartJS.register(RadialLinearScale, LineElement, PointElement, Tooltip, Legend)

const radarOptions: ChartOptions<'radar'> = {
  animation: { duration: 800, easing: 'easeOutQuart' },
  maintainAspectRatio: false,
  plugins: {
    legend: {
      align: 'center',
      position: 'bottom',
      labels: {
        boxHeight: 10,
        boxWidth: 10,
        color: '#4b5563',
        font: { family: 'Open Sans, Inter, sans-serif', size: 16 },
        usePointStyle: true,
      },
    },
    tooltip: {
      backgroundColor: '#fff',
      borderColor: '#d1d5db',
      borderWidth: 1,
      bodyColor: '#111827',
      displayColors: false,
      titleColor: '#111827',
    },
  },
  responsive: true,
  scales: {
    r: {
      angleLines: { color: '#e5e7eb' },
      beginAtZero: true,
      grid: { color: '#e5e7eb' },
      max: 100,
      pointLabels: { color: '#6b7280', font: { family: 'Open Sans, Inter, sans-serif', size: 12 } },
      ticks: { backdropColor: 'transparent', color: '#6b7280', stepSize: 25 },
    },
  },
}

export function RisksCharts() {
  const radarData = useMemo<ChartData<'radar'>>(() => ({
    datasets: [
      {
        backgroundColor: 'rgba(37, 99, 235, 0.16)',
        borderColor: '#2563eb',
        borderWidth: 2,
        data: riskFactors.map((item) => item.value),
        label: 'Индекс влияния',
        pointBackgroundColor: '#2563eb',
        pointBorderColor: '#fff',
        pointHoverRadius: 5,
        pointRadius: 3,
      },
    ],
    labels: riskFactors.map((item) => item.label),
  }), [])

  return (
    <div className="risks-charts-grid">
      <section className="risks-chart-card risks-chart-card--distribution">
        <h2>Распределение рисков</h2>
        <div className="risk-distribution-chart" aria-label="Распределение рисков">
          <div className="risk-distribution-chart__rows">
            {riskDistribution.map((item) => (
              <div className="risk-distribution-chart__row" key={item.label}>
                <span className="risk-distribution-chart__label">{item.label}</span>
                <div className="risk-distribution-chart__track">
                  <span
                    className="risk-distribution-chart__bar"
                    style={{ backgroundColor: item.color, width: `${(item.value / 40) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="risk-distribution-chart__axis">
            <span>0</span>
            <span>10</span>
            <span>20</span>
            <span>30</span>
            <span>40</span>
          </div>
        </div>
        <div className="risks-chart-card__notes">
          <p>50 единиц оборудования под мониторингом</p>
          <p><span>3 критичных</span> требуют срочных действий</p>
        </div>
      </section>

      <section className="risks-chart-card risks-chart-card--factors">
        <h2>Факторы риска (по степени влияния)</h2>
        <div className="risks-chart-card__canvas">
          <Radar data={radarData} options={radarOptions} />
        </div>
      </section>
    </div>
  )
}
