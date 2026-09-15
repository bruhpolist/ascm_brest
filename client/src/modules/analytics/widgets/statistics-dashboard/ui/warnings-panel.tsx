import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { systemWarnings, type SystemWarning, type WarningAlert } from '../model/statistics-data'

type WarningsPanelProps = {
  warnings?: WarningAlert[]
}

function getWarningTone(severity: WarningAlert['severity']): SystemWarning['tone'] {
  if (severity === 'critical') return 'danger'
  if (severity === 'warning') return 'warning'
  return 'info'
}

function getWarnings(warnings?: WarningAlert[]): SystemWarning[] {
  const activeWarnings = warnings?.filter((warning) => warning.active !== false).slice(0, 4) ?? []
  if (!activeWarnings.length) return systemWarnings

  return activeWarnings.map((warning) => ({
    description: warning.description,
    id: warning.id ?? (warning as WarningAlert & { externalKey?: string }).externalKey ?? warning.title,
    meta: [warning.time, warning.location].filter(Boolean).join(' • '),
    title: warning.title,
    tone: getWarningTone(warning.severity),
  }))
}

export function WarningsPanel({ warnings }: WarningsPanelProps) {
  const preparedWarnings = getWarnings(warnings)

  return (
    <section className="statistics-panel statistics-warnings">
      <h2>Последние предупреждения</h2>

      <div className="statistics-warnings__list">
        {preparedWarnings.map((warning) => {
          const Icon = warning.tone === 'info' ? CheckCircle2 : AlertCircle

          return (
            <article className={`statistics-warning statistics-warning--${warning.tone}`} key={warning.id}>
              <Icon aria-hidden="true" size={20} strokeWidth={2} />
              <div>
                <h3>{warning.title}</h3>
                <p>{warning.description}</p>
                <span>{warning.meta}</span>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
