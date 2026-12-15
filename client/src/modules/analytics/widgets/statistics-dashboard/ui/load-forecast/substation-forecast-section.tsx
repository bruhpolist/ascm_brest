import { type SubstationForecast } from '../../model/statistics-data'

const riskTone: Record<SubstationForecast['risk'], string> = {
  'Нет оценки': 'blue',
  Высокий: 'orange',
  Критический: 'red',
  Низкий: 'green',
  Средний: 'blue',
}

type SubstationForecastSectionProps = {
  substations?: SubstationForecast[]
}

export function SubstationForecastSection({ substations }: SubstationForecastSectionProps) {
  const preparedSubstations = substations ?? []

  return (
    <section className="substation-forecast motion-section">
      <h2>Прогноз по подстанциям</h2>

      <div className="substation-forecast__table-wrap">
        <table className="substation-forecast__table">
          <thead>
            <tr>
              <th>Подстанция</th>
              <th>Текущая (МВт)</th>
              <th>Прогноз 1ч (МВт)</th>
              <th>Прогноз 24ч (МВт)</th>
              <th>Прогноз 7 дней (МВт)</th><th>Прогноз 30 дней (МВт)</th><th>Риск</th>
              <th>Факторы влияния</th>
            </tr>
          </thead>
          <tbody>
            {!preparedSubstations.length && <tr><td colSpan={8}>Прогноз ещё не получен. Запустите анализ.</td></tr>}
            {preparedSubstations.map((station) => (
              <tr key={station.id}>
                <td>{station.name}</td>
                <td>{station.current}</td>
                <td>{station.forecastHour ?? 'Нет данных'}</td>
                <td>{station.forecastDay ?? 'Нет данных'}<br /><small>{station.forecastSource === 'report-trend' ? 'Тренд отчётов' : 'Оценка ИИ'}</small></td>
                <td>{station.forecastWeek ?? 'Нет данных'}</td><td>{station.forecastMonth ?? 'Нет данных'}</td>
                <td>
                  <span className={`substation-forecast__risk substation-forecast__risk--${riskTone[station.risk]}`}>
                    {station.risk}
                  </span>
                </td>
                <td>
                  <div className="substation-forecast__factors">
                    {station.factors.map((factor) => (
                      <span key={factor}>{factor}</span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
