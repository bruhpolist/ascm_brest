import { db } from '../../db.js'
import { buildDeviceState, isVisibleLoraDevice } from './telemetry.js'
import { exceedsCritical, type MetricSetting } from './limits.js'

export async function getMetricSettings() {
  const result = await db.query<MetricSetting>('select topic, key, min, max, critical, critical_direction as "criticalDirection" from mqtt_metric_limits')
  return result.rows
}

export async function getMetricInventory() {
  const [states, settings] = await Promise.all([
    db.query('select topic, payload, field_times as "fieldTimes", received_at as "receivedAt", retained from mqtt_device_states'),
    getMetricSettings(),
  ])
  return states.rows.flatMap((row) => {
    const state = buildDeviceState({ ...row, receivedAt: new Date(row.receivedAt).toISOString() })
    if (!isVisibleLoraDevice(state) || !state.topic.startsWith('lora/')) return []
    return state.fields.map((field) => {
      const limits = settings.find((s) => s.topic === state.topic && s.key === field.key)
        ?? { min: null, max: null, critical: null, criticalDirection: 'above' as const }
      const value = field.numericValue ?? (typeof field.value === 'number' ? field.value : null)
      return { ...limits, topic: state.topic, key: field.key, label: field.label, unit: field.unit,
        deviceName: state.name, currentValue: value, updatedAt: field.updatedAt, retained: state.retained,
        isCritical: exceedsCritical(value, limits) }
    })
  })
}

export async function saveMetricSettings(settings: MetricSetting[]) {
  const connection = await db.connect()
  try {
    await connection.query('BEGIN')
    for (const row of settings) {
      await connection.query(`delete from mqtt_metric_alert_states a using mqtt_metric_limits l
        where a.topic=l.topic and a.key=l.key and l.topic=$1 and l.key=$2
        and (l.critical is distinct from $3::double precision or l.critical_direction <> $4)`,
      [row.topic, row.key, row.critical, row.criticalDirection])
      await connection.query(`insert into mqtt_metric_limits (topic, key, min, max, critical, critical_direction)
        values ($1,$2,$3,$4,$5,$6) on conflict (topic,key) do update set
        min=excluded.min,max=excluded.max,critical=excluded.critical,critical_direction=excluded.critical_direction,
        updated_at=now()`, [row.topic, row.key, row.min, row.max, row.critical, row.criticalDirection])
    }
    await connection.query('COMMIT')
  } catch (error) { await connection.query('ROLLBACK'); throw error }
  finally { connection.release() }
}
