import { db } from '../../db.js'
import { broadcastRealtimeToUser } from '../../realtime.js'
import type { MqttMessage } from './message.js'
import { normalizeLoraMessage } from './lora.js'
import { buildDeviceState, isVisibleLoraDevice } from './telemetry.js'
import { getMetricSettings } from './settings.js'
import { exceedsCritical } from './limits.js'
import { mqttNotificationTarget } from './notification-target.js'

export async function evaluateMqttAlerts(message: MqttMessage) {
  // Retained не является подтверждением нового измерения и не создаёт тревогу.
  if (message.retained) return
  const normalized = normalizeLoraMessage(message)
  const device = buildDeviceState({ topic: normalized.deviceTopic, payload: normalized.payload,
    fieldTimes: {}, receivedAt: message.receivedAt, retained: false })
  if (!isVisibleLoraDevice(device)) return
  const settings = await getMetricSettings()
  for (const field of device.fields) {
    const rule = settings.find((s) => s.topic === device.topic && s.key === field.key)
    const value = field.numericValue ?? field.value
    if (!rule || rule.critical === null || typeof value !== 'number') continue
    const active = exceedsCritical(value, rule)
    // Изменение состояния и создание уведомлений атомарны. Одинаковые критические
    // публикации не повторяют уведомление, восстановление разрешает новую тревогу.
    const result = await db.query<{
      userId: string; id: string; title: string; message: string; priority: string;
      status: string; notificationType: string; createdAt: Date
    }>(`with transition as (
      insert into mqtt_metric_alert_states (topic,key,active) values ($1,$2,$3)
      on conflict (topic,key) do update set active=excluded.active,updated_at=now()
      where mqtt_metric_alert_states.active <> excluded.active returning active
    ) insert into notifications (user_id,type,title,message,priority,payload)
      select u.id,'system',$4,$5,'Критичная',jsonb_build_object('mqttTopic',$1::text,'mqttMetric',$2::text)
      from users u join user_notification_settings s on s.user_id=u.id
      where exists (select 1 from transition where active) and u.status <> 'blocked'
        and s.enabled and s.channel_in_app
        and (not s.quiet_hours_enabled or case when s.quiet_hours_start <= s.quiet_hours_end
          then (now() at time zone 'Europe/Minsk')::time not between s.quiet_hours_start and s.quiet_hours_end
          else (now() at time zone 'Europe/Minsk')::time > s.quiet_hours_end
            and (now() at time zone 'Europe/Minsk')::time < s.quiet_hours_start end)
      returning user_id as "userId",id,title,message,priority,status,type as "notificationType",created_at as "createdAt"`,
    [device.topic, field.key, active, `MQTT: критический показатель — ${field.label}`,
      `${device.deviceId}: ${field.label} = ${value}${field.unit ? ` ${field.unit}` : ''}; порог ${rule.criticalDirection === 'below' ? '≤' : '≥'} ${rule.critical}.`])
    for (const notification of result.rows) {
      const unread = await db.query("select count(*)::int as count from notifications where user_id=$1 and status='unread'", [notification.userId])
      broadcastRealtimeToUser(notification.userId, { type: 'notifications:new', userId: notification.userId,
        unreadCount: unread.rows[0].count, notification: { ...notification, alarmId: null, repairId: null,
          targetUrl: mqttNotificationTarget({ mqttTopic: device.topic }),
          createdAt: new Date(notification.createdAt).toISOString() } })
    }
  }
}
