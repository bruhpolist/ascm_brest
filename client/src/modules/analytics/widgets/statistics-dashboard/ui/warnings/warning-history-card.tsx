import criticalIcon from '../../../../../../assets/figma/warnings/alert-critical.svg'
import infoIcon from '../../../../../../assets/figma/warnings/alert-info.svg'
import warningIcon from '../../../../../../assets/figma/warnings/alert-warning.svg'
import type { WarningAlert } from '../../model/statistics-data'

const historyIconBySeverity = {
  critical: criticalIcon,
  warning: warningIcon,
  info: infoIcon,
} as const

type WarningHistoryCardProps = {
  alert: WarningAlert
}

export function WarningHistoryCard({ alert }: WarningHistoryCardProps) {
  const icon = historyIconBySeverity[alert.severity]

  return (
    <article className={`warning-history-card warning-history-card--${alert.severity}`}>
      <span className={`warning-history-card__icon warning-history-card__icon--${alert.severity}`}>
        <img alt="" src={icon} />
      </span>

      <div className="warning-history-card__content">
        <div className="warning-history-card__header">
          <h3>{alert.title}</h3>
          <span>{alert.time}</span>
        </div>

        <p>{alert.description}</p>

        <div className="warning-history-card__meta">
          <span>Оборудование: {alert.equipment}</span>
          <span>Локация: {alert.location}</span>
          <span>Статус: в истории</span>
        </div>
      </div>
    </article>
  )
}
