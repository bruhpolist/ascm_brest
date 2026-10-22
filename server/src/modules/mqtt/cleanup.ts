// Используется миграцией и проверяется на временных таблицах в MQTT-тестах.
// После удаления пересобираем состояния: пустой пакет мог обновить last_message_id
// и received_at устройства, не добавив показаний.
export const mqttCleanupSql = `
  delete from mqtt_messages
  where topic ~ '(^|/)decoded(/|$)' or raw_payload ~ '^[[:space:]]*$';

  delete from mqtt_device_states;
  with latest as (
    select distinct on (device_topic) device_topic, id, received_at, retained
    from mqtt_messages where topic ~ '(^|/)lora(/|$)' and device_topic is not null
    order by device_topic, id desc
  ), fields as (
    select distinct on (m.device_topic, f.key) m.device_topic, f.key, f.value, m.received_at
    from mqtt_messages m
    cross join lateral jsonb_each(
      case when jsonb_typeof(m.telemetry_payload) = 'object' then m.telemetry_payload else '{}'::jsonb end
    ) f
    where m.topic ~ '(^|/)lora(/|$)' and f.value <> 'null'::jsonb
    order by m.device_topic, f.key, m.id desc
  )
  insert into mqtt_device_states (topic, payload, field_times, received_at, retained, last_message_id)
  select l.device_topic,
    coalesce(jsonb_object_agg(f.key, f.value) filter (where f.key is not null), '{}'::jsonb),
    coalesce(jsonb_object_agg(f.key, f.received_at) filter (where f.key is not null), '{}'::jsonb),
    l.received_at, l.retained, l.id
  from latest l left join fields f on f.device_topic = l.device_topic
  group by l.device_topic, l.received_at, l.retained, l.id;

  alter table mqtt_messages add constraint mqtt_messages_nonempty_payload
    check (raw_payload !~ '^[[:space:]]*$');
  alter table mqtt_messages add constraint mqtt_messages_no_decoded
    check (topic !~ '(^|/)decoded(/|$)');
`
