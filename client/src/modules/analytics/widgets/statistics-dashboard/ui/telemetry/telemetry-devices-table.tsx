import { telemetryFeeders, type TelemetryFeederStatus } from '../../model/statistics-data'

const statusLabelByValue: Record<TelemetryFeederStatus, string> = {
  critical: 'Критично',
  normal: 'Норма',
  warning: 'Внимание',
}

export function TelemetryDevicesTable() {
  return (
    <section className="telemetry-table-section">
      <header>
        <h2>Данные по фидерам</h2>
      </header>

      <div className="telemetry-table-section__scroller">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Ток (А)</th>
              <th>Напряжение (В)</th>
              <th>Мощность (МВт)</th>
              <th>Температура (°C)</th>
              <th>Частота (Гц)</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {telemetryFeeders.map((feeder) => (
              <tr key={feeder.id}>
                <td>
                  <span className="telemetry-feeder-id">
                    <span className={`telemetry-status-dot telemetry-status-dot--${feeder.status}`} />
                    {feeder.id}
                  </span>
                </td>
                <td className={feeder.status === 'critical' ? 'telemetry-table-section__danger' : ''}>
                  {feeder.current}
                </td>
                <td>{feeder.voltage}</td>
                <td>{feeder.power}</td>
                <td className={feeder.status !== 'normal' ? 'telemetry-table-section__danger' : ''}>
                  {feeder.temperature}
                </td>
                <td>{feeder.frequency}</td>
                <td>
                  <span className={`telemetry-status-badge telemetry-status-badge--${feeder.status}`}>
                    {statusLabelByValue[feeder.status]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
