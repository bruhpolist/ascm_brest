import { useMemo } from 'react'
import {
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  PointElement,
  RadialLinearScale,
  type ChartData,
  type ChartOptions,
  Tooltip,
} from 'chart.js'
import { Radar } from 'react-chartjs-2'
import { type AiStatisticsAnalysis, type RiskEquipment } from '../../model/statistics-data'

ChartJS.register(RadialLinearScale, LineElement, PointElement, Tooltip, Legend, Filler)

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
      callbacks: {
        label: ({ raw }) => raw === 0 ? 'Фактор не выявлен' : `Индекс влияния: ${raw}/100`,
      },
    },
  },
  responsive: true,
  scales: {
    r: {
      angleLines: { color: '#e5e7eb' },
      min: 0,
      grid: { color: '#e5e7eb' },
      max: 100,
      pointLabels: { color: '#6b7280', font: { family: 'Open Sans, Inter, sans-serif', size: 12 } },
      ticks: { backdropColor: 'transparent', color: '#6b7280', stepSize: 25 },
    },
  },
}


type RisksChartsProps = {
  distribution?: NonNullable<NonNullable<AiStatisticsAnalysis['risks']>['distribution']>
  equipment?: RiskEquipment[]
  factors?: NonNullable<NonNullable<AiStatisticsAnalysis['risks']>['factors']>
}

const riskColors = new Map([
  ['Критический', '#ef4444'],
  ['Высокий', '#f97316'],
  ['Средний', '#f0b100'],
  ['Низкий', '#22c55e'],
])

function getRiskDistribution(equipment?: RiskEquipment[], distribution?: RisksChartsProps['distribution']) {
  if (distribution?.length) {
    return distribution.map((item) => ({
      color: item.color || riskColors.get(item.label) || '#64748b',
      label: item.label,
      value: item.value,
    }))
  }

  if (!equipment?.length) return []

  const counts = new Map([
    ['Критический', 0],
    ['Высокий', 0],
    ['Средний', 0],
    ['Низкий', 0],
  ])

  for (const item of equipment) {
    if (item.level === 'critical') counts.set('Критический', (counts.get('Критический') ?? 0) + 1)
    else if (item.level === 'high') counts.set('Высокий', (counts.get('Высокий') ?? 0) + 1)
    else if (item.level === 'medium') counts.set('Средний', (counts.get('Средний') ?? 0) + 1)
    else counts.set('Низкий', (counts.get('Низкий') ?? 0) + 1)
  }

  return Array.from(counts.entries()).map(([label, value]) => ({
    color: riskColors.get(label) ?? '#64748b',
    label,
    value,
  }))
}

function getRiskFactors(equipment?: RiskEquipment[], factors?: RisksChartsProps['factors']) {
  if (factors?.length) return factors
  if (!equipment?.length) return []

  const factorRules = [
    { label: 'Износ', pattern: /износ|wear|age/i },
    { label: 'Перегрузка', pattern: /перегруз|load|power|мощн/i },
    { label: 'Температура', pattern: /темп|temperature|°c/i },
    { label: 'Погода', pattern: /погод|ветер|осад|weather/i },
    { label: 'Возраст', pattern: /возраст|age/i },
    { label: 'Вибрация', pattern: /вибрац|vibration/i },
  ]

  const derivedFactors = factorRules.map((rule) => {
    const matched = equipment.filter((item) => item.factors.some((factor) => rule.pattern.test(factor)))
    const value = matched.length
      ? Math.round(matched.reduce((sum, item) => sum + item.riskIndex, 0) / matched.length)
      : 0

    return { label: rule.label, value }
  }).filter((item) => item.value > 0)

  return derivedFactors.length ? derivedFactors : []
}

export function RisksCharts({ distribution, equipment, factors }: RisksChartsProps) {
  return (
    <div className="risks-charts-grid">
      <RiskDistributionChart distribution={distribution} equipment={equipment} />
      <RiskFactorsChart equipment={equipment} factors={factors} />
    </div>
  )
}

export function RiskDistributionChart({ distribution, equipment }: Pick<RisksChartsProps, 'distribution' | 'equipment'>) {
  const preparedDistribution = useMemo(
    () => getRiskDistribution(equipment, distribution),
    [distribution, equipment],
  )
  const maxDistributionValue = Math.max(4, ...preparedDistribution.map((item) => item.value))

  return (
    <section className="risks-chart-card risks-chart-card--distribution">
      <h2>Распределение рисков</h2>
      <div className="risk-distribution-chart" aria-label="Распределение рисков">
        <div className="risk-distribution-chart__rows">
          {preparedDistribution.map((item) => (
            <div className="risk-distribution-chart__row" key={item.label}>
              <span className="risk-distribution-chart__label">{item.label}</span>
              <div className="risk-distribution-chart__track">
                <span
                  className="risk-distribution-chart__bar"
                  style={{ backgroundColor: item.color, width: `${(item.value / maxDistributionValue) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="risk-distribution-chart__axis">
          <span>0</span>
          <span>{Math.round(maxDistributionValue / 4)}</span>
          <span>{Math.round(maxDistributionValue / 2)}</span>
          <span>{Math.round(maxDistributionValue * 0.75)}</span>
          <span>{maxDistributionValue}</span>
        </div>
      </div>
      <div className="risks-chart-card__notes">
        <p>{preparedDistribution.reduce((total, item) => total + item.value, 0)} приборов с оценкой риска</p>
        <p><span>{preparedDistribution.find((item) => item.label === 'Критический')?.value ?? 0} критичных</span> требуют срочных действий</p>
      </div>
    </section>
  )
}

const standardRiskAxes = [
  'Температура', 'Мощность', 'Ток', 'Перегрузка', 'Аварийное состояние', 'Недоступность', 'Износ',
]

export function RiskFactorsChart({ equipment, factors }: Pick<RisksChartsProps, 'equipment' | 'factors'>) {
  const preparedFactors = useMemo(
    () => getRiskFactors(equipment, factors),
    [equipment, factors],
  )
  const radarData = useMemo<ChartData<'radar'>>(() => {
    const values = new Map(preparedFactors.map(({ label, value }) => [label, value]))
    const labels = [...new Set([...standardRiskAxes, ...values.keys()])]
    return {
      labels,
      datasets: [{
        backgroundColor: 'rgba(37, 99, 235, 0.16)',
        borderColor: '#2563eb',
        borderWidth: 2,
        data: labels.map(label => values.get(label) ?? 0),
        fill: 'origin',
        label: 'Индекс влияния',
        pointBackgroundColor: '#2563eb',
        pointBorderColor: '#fff',
        pointHoverRadius: 5,
        pointRadius: 3,
      }],
    }
  }, [preparedFactors])

  return (
    <section className="risks-chart-card risks-chart-card--factors">
      <h2>Факторы риска (по степени влияния)</h2>
      {preparedFactors.length ? <div className="risks-chart-card__canvas">
        <Radar data={radarData} options={radarOptions} />
      </div> : <p>Факторы риска не получены.</p>}
    </section>
  )
}
