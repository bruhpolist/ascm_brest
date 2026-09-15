import criticalIcon from '../../../../../../assets/figma/warnings/alert-critical.svg'
import infoIcon from '../../../../../../assets/figma/warnings/alert-info.svg'
import warningIcon from '../../../../../../assets/figma/warnings/alert-warning.svg'
import closeIcon from '../../../../../../assets/figma/warnings/close.svg'
import type { WarningAlert } from '../../model/statistics-data'

const alertIconBySeverity = {
  critical: criticalIcon,
  warning: warningIcon,
  info: infoIcon,
} as const

type WarningAlertCardProps = {
  alert: WarningAlert
  isLeaving?: boolean
  onDismiss?: (id: string) => void
}

export function WarningAlertCard({ alert, isLeaving = false, onDismiss }: WarningAlertCardProps) {
  const icon = alertIconBySeverity[alert.severity]

  return (
    <article className={`warning-alert-card warning-alert-card--${alert.severity} ${isLeaving ? 'warning-alert-card--leaving' : ''}`}>
      <div className="warning-alert-card__body">
        <span className={`warning-alert-card__icon warning-alert-card__icon--${alert.severity}`}>
          <img alt="" src={icon} />
        </span>

        <div className="warning-alert-card__content">
          <div className="warning-alert-card__title-row">
            <h3>{alert.title}</h3>
            <span>{alert.time}</span>
          </div>

          <p>{alert.description}</p>

          <div className="warning-alert-card__meta">
            <span>Оборудование: {alert.equipment}</span>
            <span>Локация: {alert.location}</span>
          </div>

          <div className="warning-alert-card__actions">
            {alert.actions.map((action) => (
              <button key={action} type="button">
                {action}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button
        className="warning-alert-card__close"
        disabled={isLeaving}
        onClick={() => onDismiss?.(alert.id)}
        type="button"
        aria-label="Скрыть оповещение"
      >
        <img alt="" src={closeIcon} />
      </button>
    </article>
  )
}
