import { loadForecastFactors } from '../../model/statistics-data'
import { LoadForecastFactorCard } from './load-forecast-factor-card'

export function LoadForecastFactorsSection() {
  return (
    <section className="load-forecast-factors motion-section">
      <h2>Календарные и социальные факторы</h2>
      <div className="load-forecast-factors__grid">
        {loadForecastFactors.map((factor) => (
          <LoadForecastFactorCard factor={factor} key={factor.id} />
        ))}
      </div>
    </section>
  )
}
