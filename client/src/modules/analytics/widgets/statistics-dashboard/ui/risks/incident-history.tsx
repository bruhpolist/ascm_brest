import { incidentHistory } from '../../model/statistics-data'
import alertCriticalIcon from '../../../../../../assets/figma/warnings/alert-critical.svg'
import alertInfoIcon from '../../../../../../assets/figma/warnings/alert-info.svg'
import alertWarningIcon from '../../../../../../assets/figma/warnings/alert-warning.svg'
import resolvedIcon from '../../../../../../assets/figma/warnings/summary-resolved.svg'

const severityClassByLabel = {
  Высокий: 'high',
  Критический: 'critical',
  Низкий: 'low',
  Средний: 'medium',
} as const

const severityIconByLabel = {
  Высокий: alertWarningIcon,
  Критический: alertCriticalIcon,
  Низкий: alertInfoIcon,
  Средний: alertWarningIcon,
} as const

export function IncidentHistory() {
  return (
    <section className="incident-history-section">
      <h2>История инцидентов (последние 30 дней)</h2>

      <div className="incident-history-section__list">
        {incidentHistory.map((incident) => (
          <article className="incident-history-card" key={incident.id}>
            <div className="incident-history-card__main">
              <span className={`incident-history-card__icon incident-history-card__icon--${severityClassByLabel[incident.severity]}`}>
                <img alt="" aria-hidden="true" src={severityIconByLabel[incident.severity]} />
              </span>
              <div>
                <h3>
                  <strong>{incident.equipment}</strong>
                  <span>•</span>
                  <em>{incident.type}</em>
                </h3>
                <p>{incident.date}</p>
              </div>
            </div>
            <div className="incident-history-card__badges">
              <span className={`incident-severity-badge incident-severity-badge--${severityClassByLabel[incident.severity]}`}>
                <img alt="" aria-hidden="true" src={severityIconByLabel[incident.severity]} />
                {incident.severity}
              </span>
              <span className="incident-status-badge">
                <img alt="" aria-hidden="true" src={resolvedIcon} />
                {incident.status}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
