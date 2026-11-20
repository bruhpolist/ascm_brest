import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import { db } from '../../db.js'
import { hasPermission, type AuthenticatedUser } from '../../auth.js'
import { broadcastRealtime } from '../../realtime.js'

export class AlarmCaseError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}

export const resolutionConditions: Record<string, string> = {
  auto_restored: 'restored',
  without_repair: 'restored',
  inspection_ok: 'restored',
  repaired: 'restored',
  expected: 'expected',
  invalid_signal: 'invalid',
}

function text(value: unknown, label: string, min = 1, max = 4000) {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.trim().length > max
  ) {
    throw new AlarmCaseError(`${label}: от ${min} до ${max} символов`)
  }
  return value.trim()
}
function date(value: unknown, label: string) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/.test(value) ||
    !Number.isFinite(new Date(value).getTime())
  )
    throw new AlarmCaseError(`Укажите ${label} с часовым поясом`)
  return new Date(value)
}
export function canRespond(user: AuthenticatedUser) {
  return (
    hasPermission(user, 'Аварии', 'approve') ||
    hasPermission(user, 'Аварии', 'close')
  )
}

async function assignee(client: PoolClient, value: unknown) {
  if (typeof value !== 'string' || !/^[\da-f-]{36}$/i.test(value))
    throw new AlarmCaseError('Выберите ответственного')
  const result = await client.query(
    `select u.id, u.full_name from users u join roles r on r.id=u.role_id
    where u.id=$1 and u.status='active' and (r.permissions->>'all'='true'
      or r.permissions->'Аварии' ?| array['approve','close'])`,
    [value],
  )
  if (!result.rows[0])
    throw new AlarmCaseError('Ответственный недоступен для назначения')
  return result.rows[0]
}

export async function getAlarmCase(id: string, user: AuthenticatedUser) {
  if (!/^[\da-f-]{36}$/i.test(id))
    throw new AlarmCaseError('Некорректный идентификатор аварии')
  const result = await db.query(
    `select a.id, a.title, a.description, a.priority, a.status,
    a.device_id as "deviceId", a.device_value as "deviceValue", a.parameter_line as "parameterLine",
    a.occurred_at as "occurredAt", a.confirmed_at as "confirmedAt", a.closed_at as "closedAt",
    a.process_status as "processStatus", a.service_request_id as "serviceRequestId", a.repair_id as "repairId",
    coalesce(s.condition_status,'unknown') as "conditionStatus", s.assessment_note as "assessmentNote",
    s.assessed_at as "assessedAt", s.observation_until as "observationUntil", s.resolution,
    s.resolution_note as "resolutionNote", u.full_name as "ownerName", s.owner_id as "ownerId"
    from alarms a left join alarm_case_state s on s.alarm_id=a.id left join users u on u.id=s.owner_id where a.id=$1`,
    [id],
  )
  const alarm = result.rows[0]
  if (!alarm) throw new AlarmCaseError('Авария не найдена', 404)
  const [history, requests, repairs, users] = await Promise.all([
    db.query(
      `select id, action, title, description, actor_name as "actorName", actor_role as "actorRole",
      occurred_at as "occurredAt", details from alarm_timeline where alarm_id=$1 order by occurred_at desc,id desc`,
      [id],
    ),
    db.query(
      `select id, number, title, status, executor, due_label as "dueLabel", act, checklist
      from service_requests where id=$1`,
      [alarm.serviceRequestId],
    ),
    db.query(
      `select id, equipment, substation, status, executor_name as "executorName", planned_date::text as date,
      to_char(start_time,'HH24:MI') as "startTime", to_char(end_time,'HH24:MI') as "endTime", reason, impact,
      coalesce((select jsonb_agg(jsonb_build_object('id', rc.id, 'authorName', rc.author_name, 'message', rc.message, 'createdAt', rc.created_at) order by rc.created_at desc)
        from repair_comments rc where rc.repair_id = repairs.id), '[]'::jsonb) as comments
      from repairs where id=$1`,
      [alarm.repairId],
    ),
    canRespond(user)
      ? db.query(`select u.id,u.full_name as "fullName" from users u join roles r on r.id=u.role_id
      where u.status='active' and (r.permissions->>'all'='true' or r.permissions->'Аварии' ?| array['approve','close']) order by u.full_name`)
      : Promise.resolve({ rows: [] }),
  ])
  return {
    alarm,
    history: history.rows,
    inspection: requests.rows[0] ?? null,
    repair: repairs.rows[0] ?? null,
    assignees: users.rows,
    permissions: {
      respond: canRespond(user),
      close: hasPermission(user, 'Аварии', 'close'),
    },
  }
}

export async function respondToAlarm(
  id: string,
  input: Record<string, unknown>,
  user: AuthenticatedUser,
) {
  if (!/^[\da-f-]{36}$/i.test(id))
    throw new AlarmCaseError('Некорректный идентификатор аварии')
  const action = input.action
  if (
    ![
      'accept',
      'assess',
      'observe',
      'inspect',
      'inspection_result',
      'repair',
      'repair_start',
      'repair_complete',
      'comment',
      'close',
    ].includes(String(action))
  )
    throw new AlarmCaseError('Неизвестное действие')
  if (
    !canRespond(user) ||
    (action === 'close' && !hasPermission(user, 'Аварии', 'close'))
  )
    throw new AlarmCaseError('Недостаточно прав', 403)
  const client = await db.connect()
  try {
    await client.query('begin')
    const found = await client.query(
      'select * from alarms where id=$1 for update',
      [id],
    )
    const alarm = found.rows[0]
    if (!alarm) throw new AlarmCaseError('Авария не найдена', 404)
    if (alarm.status === 'Закрыта')
      throw new AlarmCaseError(
        'Обработка уже завершена. Данные доступны только для просмотра.',
        409,
      )
    await client.query(
      `insert into alarm_case_state (alarm_id) values ($1) on conflict do nothing`,
      [id],
    )
    const state = (
      await client.query('select * from alarm_case_state where alarm_id=$1', [
        id,
      ])
    ).rows[0]
    let title = '',
      description = '',
      details: Record<string, unknown> = {}
    if (action === 'accept') {
      if (alarm.status === 'Принята' && state.owner_id) {
        await client.query('commit')
        return getAlarmCase(id, user)
      }
      await client.query(
        `update alarms set status='Принята', confirmed_at=coalesce(confirmed_at,now()),process_status='investigating',updated_at=now() where id=$1`,
        [id],
      )
      await client.query(
        'update alarm_case_state set owner_id=coalesce(owner_id,$2),updated_at=now() where alarm_id=$1',
        [id, user.id],
      )
      title = 'Сообщение принято'
      description =
        'Начата проверка аварийного сообщения. Это не подтверждение устранения причины.'
    } else {
      if (alarm.status !== 'Принята')
        throw new AlarmCaseError('Сначала примите сообщение в обработку', 409)
      await client.query(
        'update alarm_case_state set owner_id=coalesce(owner_id,$2),updated_at=now() where alarm_id=$1',
        [id, user.id],
      )
      if (action === 'assess') {
        const condition = input.conditionStatus
        if (
          !['unknown', 'active', 'restored', 'expected', 'invalid'].includes(
            String(condition),
          )
        )
          throw new AlarmCaseError('Выберите состояние оборудования')
        description = text(input.note, 'Основание оценки', 10)
        await client.query(
          `update alarm_case_state set condition_status=$2,assessment_note=$3,assessed_at=now(),updated_at=now() where alarm_id=$1`,
          [id, condition, description],
        )
        title = 'Состояние оценено пользователем'
        details = { conditionStatus: condition, source: 'manual' }
      } else if (action === 'observe') {
        description = text(input.note, 'План наблюдения', 10)
        const until = date(input.until, 'срок повторной проверки')
        if (
          until.getTime() <= Date.now() ||
          until.getTime() > Date.now() + 30 * 86400000
        )
          throw new AlarmCaseError(
            'Срок наблюдения должен быть в будущем, не более 30 дней',
          )
        await client.query(
          'update alarm_case_state set observation_until=$2,updated_at=now() where alarm_id=$1',
          [id, until],
        )
        await client.query(
          `update alarms set process_status='observing',updated_at=now() where id=$1`,
          [id],
        )
        title = 'Назначено наблюдение'
        details = { until: until.toISOString() }
      } else if (action === 'inspect') {
        if (alarm.service_request_id)
          throw new AlarmCaseError(
            'Заявка уже связана с сообщением. Используйте её результат.',
            409,
          )
        description = text(input.note, 'Задание на осмотр', 10)
        const executor = await assignee(client, input.executorId)
        const due = date(input.dueAt, 'срок осмотра')
        if (due.getTime() <= Date.now())
          throw new AlarmCaseError('Срок осмотра должен быть в будущем')
        const request = (
          await client.query(
            `insert into service_requests
          (external_key,number,alarm_id,device_id,title,subscriber,resource,status,priority,executor,due_label,created_by,updated_by,history,checklist)
          values (gen_random_uuid()::text,'ОС-'||upper(substr(gen_random_uuid()::text,1,8)),$1,$2,$3,$4,'equipment','accepted',$5,$6,$7,$8,$8,$9::jsonb,$10::jsonb) returning id,number`,
            [
              id,
              alarm.device_id,
              `Осмотр: ${alarm.title}`,
              alarm.device_value ?? '',
              alarm.priority === 'Критичная' ? 'critical' : 'normal',
              executor.full_name,
              new Intl.DateTimeFormat('ru-RU', {
                dateStyle: 'short',
                timeStyle: 'short',
                timeZone: 'Europe/Minsk',
              }).format(due),
              user.id,
              JSON.stringify([
                {
                  id: randomUUID(),
                  title: 'Назначен осмотр из аварийного сообщения',
                  meta: description,
                },
              ]),
              JSON.stringify([
                {
                  id: 'equipment',
                  label: 'Проверить состояние оборудования',
                  required: true,
                  checked: false,
                },
                {
                  id: 'readings',
                  label: 'Проверить актуальные показания',
                  required: true,
                  checked: false,
                },
                {
                  id: 'result',
                  label: 'Зафиксировать результат осмотра',
                  required: true,
                  checked: false,
                },
              ]),
            ],
          )
        ).rows[0]
        await client.query(
          `update alarms set service_request_id=$2,process_status='inspection',updated_at=now() where id=$1`,
          [id, request.id],
        )
        title = 'Назначен осмотр'
        details = {
          requestId: request.id,
          number: request.number,
          executorId: executor.id,
          dueAt: due.toISOString(),
        }
      } else if (action === 'inspection_result') {
        if (!alarm.service_request_id)
          throw new AlarmCaseError('Сначала назначьте осмотр', 409)
        if (
          !['no_fault', 'fault_found', 'uncertain'].includes(
            String(input.outcome),
          )
        )
          throw new AlarmCaseError('Выберите результат осмотра')
        if (input.inspectionConfirmed !== true)
          throw new AlarmCaseError(
            'Подтвердите выполнение осмотра и проверки показаний',
          )
        description = text(input.note, 'Результат осмотра', 10)
        const act = {
          controlResult:
            input.outcome === 'no_fault'
              ? 'passed'
              : input.outcome === 'fault_found'
                ? 'violation'
                : 'pending',
          inspectionOutcome: input.outcome,
          inspectionNote: description,
          recordedBy: user.id,
          recordedAt: new Date().toISOString(),
        }
        const updated = await client.query(
          `update service_requests set status='completed',act=act||$2::jsonb,
          checklist=(select coalesce(jsonb_agg(item||'{"checked":true}'::jsonb),'[]') from jsonb_array_elements(checklist) item),
          updated_by=$3,updated_at=now(),history=jsonb_build_array($4::jsonb)||history where id=$1 and status not in ('completed','cancelled') returning id`,
          [
            alarm.service_request_id,
            JSON.stringify(act),
            user.id,
            JSON.stringify({
              id: randomUUID(),
              title: 'Осмотр завершён',
              meta: description,
            }),
          ],
        )
        if (!updated.rowCount)
          throw new AlarmCaseError('Осмотр уже завершён или отменён', 409)
        await client.query(
          `update alarms set process_status='inspection_done',updated_at=now() where id=$1`,
          [id],
        )
        title = 'Записан результат осмотра'
        await client.query(
          `update alarm_case_state set condition_status='unknown',assessment_note='',assessed_at=null,updated_at=now() where alarm_id=$1`,
          [id],
        )
        details = {
          outcome: input.outcome,
          requestId: alarm.service_request_id,
        }
      } else if (action === 'repair') {
        if (alarm.repair_id)
          throw new AlarmCaseError('Ремонт уже связан с сообщением', 409)
        const executor = await assignee(client, input.executorId)
        let equipment = text(input.equipment, 'Оборудование', 1, 220),
          substation = text(input.substation, 'Объект', 1, 220)
        let deviceId = alarm.device_id
        if (input.deviceId) {
          if (typeof input.deviceId !== 'string' || !/^[\da-f-]{36}$/i.test(input.deviceId)) throw new AlarmCaseError('Выберите устройство из списка')
          const selected = (await client.query(`select d.id, d.name, s.code from devices d join substations s on s.id = d.substation_id where d.id = $1`, [input.deviceId])).rows[0]
          if (!selected || selected.code !== substation) throw new AlarmCaseError('Устройство не относится к выбранной подстанции')
          deviceId = selected.id
          equipment = selected.name
        }
        description = text(input.note, 'Причина и состав работ', 10)
        const impact = text(input.impact, 'Влияние работ', 3, 1000)
        const day = text(input.date, 'Дата работ', 10, 10)
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
          !Number.isFinite(new Date(day).getTime()) ||
          new Date(day).toISOString().slice(0, 10) !== day
        )
          throw new AlarmCaseError('Некорректная дата работ')
        const start = text(input.startTime, 'Начало работ', 5, 5),
          end = text(input.endTime, 'Окончание работ', 5, 5)
        if (
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) ||
          end <= start
        )
          throw new AlarmCaseError(
            'Окончание работ должно быть позже начала в пределах выбранного дня',
          )
        const duration =
          Number(end.slice(0, 2)) * 60 +
          Number(end.slice(3)) -
          (Number(start.slice(0, 2)) * 60 + Number(start.slice(3)))
        const repair = (
          await client.query(
            `insert into repairs (external_key,alarm_id,service_request_id,device_id,substation,equipment,repair_type,
          planned_date,start_time,end_time,duration_label,priority,reason,impact,status,executor_name,created_by,updated_by)
          values (gen_random_uuid()::text,$1,$2,$3,$4,$5,'Аварийный',$6::date,$7::time,$8::time,$9,$10,$11,$12,'planned',$13,$14,$14) returning id`,
            [
              id,
              alarm.service_request_id,
              deviceId,
              substation,
              equipment,
              day,
              start,
              end,
              `${duration} мин`,
              alarm.priority === 'Критичная'
                ? 'Критический'
                : alarm.priority === 'Высокая'
                  ? 'Высокий'
                  : 'Средний',
              description,
              impact,
              executor.full_name,
              user.id,
            ],
          )
        ).rows[0]
        await client.query(
          `update alarms set repair_id=$2,process_status='repair_planned',updated_at=now() where id=$1`,
          [id, repair.id],
        )
        if (alarm.service_request_id)
          await client.query(
            'update service_requests set repair_id=$2,updated_at=now() where id=$1',
            [alarm.service_request_id, repair.id],
          )
        title = 'Пользователь запланировал ремонт'
        details = {
          repairId: repair.id,
          executorId: executor.id,
          date: day,
          startTime: start,
          endTime: end,
          impact,
        }
      } else if (action === 'repair_start' || action === 'repair_complete') {
        if (!alarm.repair_id)
          throw new AlarmCaseError('Связанный ремонт не найден', 409)
        description = text(
          input.note,
          action === 'repair_start' ? 'План выполнения' : 'Результат работ',
          10,
        )
        const expected = action === 'repair_start' ? 'planned' : 'in-progress',
          next = action === 'repair_start' ? 'in-progress' : 'completed'
        const updated = await client.query(
          'update repairs set status=$2,updated_by=$3,updated_at=now() where id=$1 and status=$4 returning id',
          [alarm.repair_id, next, user.id, expected],
        )
        if (!updated.rowCount)
          throw new AlarmCaseError(
            'Статус ремонта уже изменился. Обновите данные.',
            409,
          )
        await client.query(
          'update alarms set process_status=$2,updated_at=now() where id=$1',
          [
            id,
            action === 'repair_start' ? 'repair_in_progress' : 'verification',
          ],
        )
        title =
          action === 'repair_start'
            ? 'Ремонт начат'
            : 'Работы завершены; требуется проверка состояния'
        await client.query(
          `update alarm_case_state set condition_status='unknown',assessment_note='',assessed_at=null,updated_at=now() where alarm_id=$1`,
          [id],
        )
        details = { repairId: alarm.repair_id }
      } else if (action === 'comment') {
        description = text(input.note, 'Комментарий', 3)
        title = 'Добавлен комментарий'
      } else if (action === 'close') {
        const resolution = String(input.resolution)
        const expected = resolutionConditions[resolution]
        if (!expected) throw new AlarmCaseError('Выберите результат обработки')
        description = text(input.note, 'Основание завершения', 10)
        if (state.condition_status !== expected)
          throw new AlarmCaseError(
            'Сначала зафиксируйте соответствующее состояние оборудования с основанием оценки',
            409,
          )
        const repair = (
          await client.query(
            'select status from repairs where id=$1 for update',
            [alarm.repair_id],
          )
        ).rows[0]
        const inspection = (
          await client.query(
            'select status,act from service_requests where id=$1 for update',
            [alarm.service_request_id],
          )
        ).rows[0]
        if (resolution === 'repaired' && repair?.status !== 'completed')
          throw new AlarmCaseError('Сначала завершите связанный ремонт', 409)
        if (
          resolution === 'inspection_ok' &&
          (inspection?.status !== 'completed' ||
            inspection.act?.inspectionOutcome !== 'no_fault')
        )
          throw new AlarmCaseError(
            'Нужен завершённый осмотр с результатом «Неисправность не обнаружена»',
            409,
          )
        const openWork = Boolean(
          (repair && repair.status !== 'completed') ||
            (inspection &&
              !['completed', 'cancelled'].includes(inspection.status)),
        )
        if (openWork && input.openWorkAcknowledged !== true)
          throw new AlarmCaseError(
            'Подтвердите, что незавершённые работы остаются самостоятельными задачами',
            409,
          )
        await client.query(
          `update alarms set status='Закрыта',accent='green',closed_at=now(),process_status='closed',updated_at=now() where id=$1`,
          [id],
        )
        await client.query(
          `update alarm_case_state set resolution=$2,resolution_note=$3,observation_until=null,updated_at=now() where alarm_id=$1`,
          [id, resolution, description],
        )
        title = 'Обработка завершена'
        details = {
          resolution,
          conditionStatus: state.condition_status,
          openWorkAcknowledged: openWork,
          assessmentSource: 'manual',
        }
      }
    }
    await client.query(
      `insert into alarm_timeline (alarm_id,external_key,action,title,description,actor_user_id,actor_name,actor_role,details)
      values ($1,gen_random_uuid()::text,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
      [
        id,
        action === 'close'
          ? 'closed'
          : action === 'accept'
            ? 'confirmed'
            : String(action),
        title,
        description,
        user.id,
        user.fullName,
        user.position,
        JSON.stringify(details),
      ],
    )
    await client.query(
      `insert into logs (user_id,actor_login,entity_type,entity_id,action,message,object_name,status,severity,scope)
      values ($1,$2,'alarm',$3,$4,$5,$6,'success','info','audit')`,
      [user.id, user.email, id, title, description, alarm.title],
    )
    await client.query('commit')
    broadcastRealtime({ type: 'alarms:changed' })
    broadcastRealtime({ type: 'system-events:changed' })
    broadcastRealtime({ type: 'logs:changed', scope: 'audit' })
    if (action === 'inspect' || action === 'inspection_result')
      broadcastRealtime({ type: 'service-requests:changed' })
    if (String(action).startsWith('repair'))
      broadcastRealtime({ type: 'repairs:changed' })
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
  return getAlarmCase(id, user)
}
