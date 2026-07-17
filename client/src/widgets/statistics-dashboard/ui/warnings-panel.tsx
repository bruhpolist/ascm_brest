import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { systemWarnings } from '../model/statistics-data'

export function WarningsPanel() {
  return (
    <section className="statistics-panel statistics-warnings">
      <h2>Последние предупреждения</h2>

      <div className="statistics-warnings__list">
        {systemWarnings.map((warning) => {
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
