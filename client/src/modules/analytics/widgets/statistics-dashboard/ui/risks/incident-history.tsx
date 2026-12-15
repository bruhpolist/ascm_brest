import { useState } from 'react'
import { Pagination } from '../../../../../../shared/ui/pagination'
import { useReportTelemetry } from '../../model/report-analytics'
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
  const { telemetry, error } = useReportTelemetry()
  const incidents = telemetry?.incidents ?? []
  const [page, setPage] = useState(1)
  const pageSize = 5
  const pages = Math.max(1, Math.ceil(incidents.length / pageSize))
  const currentPage = Math.min(page, pages)
  const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Minsk' })
  return (
    <section className="incident-history-section">
      <h2>История инцидентов</h2>

      <div className="incident-history-section__list">
        {!incidents.length && <p>{error || (telemetry ? 'За 30 дней до даты отчёта инцидентов нет.' : 'Загружаем журнал…')}</p>}
        {incidents.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((incident) => {
          const severity = /критич/i.test(incident.severity) ? 'Критический' : /высок/i.test(incident.severity) ? 'Высокий' : /низк/i.test(incident.severity) ? 'Низкий' : 'Средний'
          return (
            <article className="incident-history-card" key={incident.id}>
              <div className="incident-history-card__main">
                <span className={`incident-history-card__icon incident-history-card__icon--${severityClassByLabel[severity]}`}>
                  <img alt="" aria-hidden="true" src={severityIconByLabel[severity]} />
                </span>
                <div>
                  <h3>
                    <strong>{[incident.substation, incident.equipment].filter(Boolean).join(' · ')}</strong>
                    <span>•</span>
                    <em>{incident.title}</em>
                  </h3>
                  <p>{dateFormat.format(new Date(incident.date))}</p>
                </div>
              </div>
              <div className="incident-history-card__badges">
                <span className={`incident-severity-badge incident-severity-badge--${severityClassByLabel[severity]}`}>
                  <img alt="" aria-hidden="true" src={severityIconByLabel[severity]} />
                  {severity}
                </span>
                <span className="incident-status-badge">
                  {incident.status === 'Закрыта' && <img alt="" aria-hidden="true" src={resolvedIcon} />}
                  {incident.status}
                </span>
              </div>
            </article>
          )
        })}
        <Pagination ariaLabel="Страницы истории инцидентов" currentPage={currentPage} onPageChange={setPage} pages={pages} totalCount={incidents.length} />
      </div>
    </section>
  )
}
