import { db } from '../../db.js'

export class DemoReportValidationError extends Error {}

export function generateMetricValues(cards: Array<{ id: string; values: { min: string; max: string } }>, random = Math.random) {
  return Object.fromEntries(cards.map((card) => {
    const min = Number(String(card.values.min).replace(',', '.'))
    const max = Number(String(card.values.max).replace(',', '.'))
    if (!String(card.values.min).trim() || !String(card.values.max).trim() || !Number.isFinite(min) || !Number.isFinite(max) || min > max)
      throw new DemoReportValidationError(`Задайте корректный диапазон показателя ${card.id}`)
    return [card.id, String(Math.min(max, Math.max(min, Math.round((min + random() * (max - min)) * 100) / 100)))]
  }))
}

export async function seedDemoReports(endDate: string, userId: string) {
  const client = await db.connect()
  try {
    await client.query('begin')
    const configuration = await client.query(`select payload from configuration_data_sections where id = 'statistics_device_metric_thresholds'`)
    const cards = configuration.rows[0]?.payload?.cards
    if (!Array.isArray(cards) || !cards.length) throw new DemoReportValidationError('Сначала сохраните пороговые значения устройств')
    generateMetricValues(cards)
    const devices = await client.query(`select d.*, s.code as substation_code, s.name as substation_name
      from devices d join substations s on s.id = d.substation_id where s.code like 'ТП №%' order by d.inventory_number`)
    if (!devices.rows.length) throw new DemoReportValidationError('Нет устройств для заполнения отчетов')
    let created = 0
    for (let offset = 13; offset >= 0; offset--) {
      const report = await client.query(`insert into daily_reports (report_date, completion_status, source, created_by, updated_by)
        values ($1::date - $2::int, 'ready', 'demo', $3, $3) on conflict (report_date) do nothing returning id`, [endDate, offset, userId])
      if (!report.rows[0]) continue
      for (const device of devices.rows) {
        const values = generateMetricValues(cards)
        await client.query(`insert into daily_report_rows (report_id, device_id, inventory_number, device_name, device_type,
          device_status, substation_code, substation_name, temperature, voltage, current_value, power, metrics)
          values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)`,
        [report.rows[0].id, device.id, device.inventory_number, device.name, device.type, device.status,
          device.substation_code, device.substation_name, values['device-temperature'] ?? null, values['device-voltage'] ?? null,
          values['device-current'] ?? null, values['device-power'] ?? null, JSON.stringify(values)])
      }
      created++
    }
    await client.query('commit')
    return { created, skipped: 14 - created, devices: devices.rows.length }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally { client.release() }
}
