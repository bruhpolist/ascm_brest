import criticalIcon from '../../../../../../assets/figma/warnings/summary-critical.svg'
import infoIcon from '../../../../../../assets/figma/warnings/summary-info.svg'
import resolvedIcon from '../../../../../../assets/figma/warnings/summary-resolved.svg'
import warningIcon from '../../../../../../assets/figma/warnings/summary-warning.svg'
import type { WarningSummaryMetric } from '../../model/statistics-data'

const summaryIconByTone = {
  critical: criticalIcon,
  warning: warningIcon,
  info: infoIcon,
  resolved: resolvedIcon,
} as const

type WarningSummaryCardProps = {
  metric: WarningSummaryMetric
}

export function WarningSummaryCard({ metric }: WarningSummaryCardProps) {
  const icon = summaryIconByTone[metric.id]

  return (
    <article className="warning-summary-card">
      <span className={`warning-summary-card__icon warning-summary-card__icon--${metric.id}`}>

        <img alt="" src={icon} />
      </span>
      <div>
        <span>{metric.label}</span>
        <strong>{metric.value}</strong>
      </div>
    </article>
  )
}
