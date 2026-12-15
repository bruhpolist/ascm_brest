import { useMemo } from 'react'
import { type AiStatisticsAnalysis, type RiskEquipment } from '../../model/statistics-data'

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

export function RiskFactorsChart({ equipment, factors }: Pick<RisksChartsProps, 'equipment' | 'factors'>) {
  const preparedFactors = useMemo(
    () => getRiskFactors(equipment, factors),
    [equipment, factors],
  )
  return <section className="risks-chart-card risks-chart-card--factors">
    <h2>Факторы риска</h2>
    <p>Средний индекс риска приборов, у которых выявлен соответствующий фактор; это не вероятность отказа.</p>
    {!preparedFactors.length && <p>Факторы риска не получены.</p>}
    {preparedFactors.map(factor => <div key={factor.label} style={{ marginBlock: 16 }}>
      <span>{factor.label} — {factor.value}/100</span>
      <progress aria-label={factor.label} value={factor.value} max={100} style={{ display: 'block', width: '100%', accentColor: '#2563eb' }} />
    </div>)}
  </section>
}
