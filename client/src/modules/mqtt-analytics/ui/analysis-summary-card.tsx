// Адаптация RiskMetricCard из Analytics: без демонстрационной модели и доменных ТП.
import type { LucideIcon } from 'lucide-react'

export function AnalysisSummaryCard({ label, value, hint, icon: Icon, tone = 'blue' }: {
  label: string; value: number | string; hint: string; icon: LucideIcon; tone?: 'blue' | 'red' | 'amber' | 'green'
}) {
  return <article className={`mqtt-analysis-summary mqtt-analysis-summary--${tone}`}>
    <div><span>{label}</span><strong>{value}</strong><p>{hint}</p></div><Icon size={24} aria-hidden="true" />
  </article>
}
