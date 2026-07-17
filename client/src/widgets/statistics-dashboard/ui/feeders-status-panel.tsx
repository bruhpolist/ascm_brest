import { ThermometerSun } from 'lucide-react'
import { feederStatusLabels, feeders } from '../model/statistics-data'

export function FeedersStatusPanel() {
  return (
    <section className="statistics-panel statistics-half-panel">
      <h2>Состояние фидеров</h2>

      <div className="feeders-list">
        {feeders.map((feeder) => (
          <div className="feeders-list__row" key={feeder.id}>
            <div className="feeders-list__name">
              <span className={`feeders-list__dot feeders-list__dot--${feeder.status}`} />
              <strong>{feeder.id}</strong>
            </div>

            <div className="feeders-list__meta">
              <span>{feeder.current}А</span>
              <span className={feeder.status === 'critical' ? 'is-critical' : ''}>
                <ThermometerSun aria-hidden="true" size={16} strokeWidth={2} />
                {feeder.temperature}°C
              </span>
              <em className={`feeders-list__badge feeders-list__badge--${feeder.status}`}>
                {feederStatusLabels[feeder.status]}
              </em>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
