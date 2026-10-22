// Адаптация RiskMetricCard из Analytics: без демонстрационной модели и доменных ТП.
import type { LucideIcon } from 'lucide-react'

export function AnalysisSummaryCard({ label, value, hint, icon: Icon, tone = 'blue' }: {
  label: string; value: number | string; hint: string; icon: LucideIcon; tone?: 'blue' | 'red' | 'amber' | 'green'
}) {
  return <article className="statistics-summary-card">
    <div><span>{label}</span><strong>{value}</strong><p className="mqtt-analysis-note">{hint}</p></div><span className={`statistics-summary-card__icon statistics-summary-card__icon--${tone === 'amber' ? 'orange' : tone}`}><Icon size={24} aria-hidden="true" /></span>
  </article>
}
