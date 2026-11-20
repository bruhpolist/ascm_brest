import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Activity,
  BellRing,
  ClipboardCheck,
  Clock3,
  MessageSquare,
  SearchCheck,
  ShieldCheck,
  Signpost,
  UserCheck,
  Wrench,
} from 'lucide-react'
import { AlarmCaseHistory } from './alarm-case-history'
import { AlarmCaseJourney, AlarmSafetyBrief } from './alarm-case-journey'
import { useAuth } from '../../../features/auth/model/use-auth'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import {
  conditionLabels,
  resolutionConditions,
  resolutionLabels,
  type AlarmCase,
} from '../model/alarm-case'
import { RepairEquipmentSelect } from './repair-equipment-select'
import './alarm-case.css'

type Action =
  | 'assess'
  | 'observe'
  | 'inspect'
  | 'inspection_result'
  | 'repair'
  | 'repair_start'
  | 'repair_complete'
  | 'comment'
  | 'close'
const actionTitles: Record<Action, string> = {
  assess: 'Оценить состояние',
  observe: 'Наблюдение',
  inspect: 'Назначить осмотр',
  inspection_result: 'Записать результат осмотра',
  repair: 'Запланировать ремонт',
  repair_start: 'Начать ремонт',
  repair_complete: 'Завершить работы',
  comment: 'Добавить комментарий',
  close: 'Завершить обработку',
}
const actionIcons = {
  assess: Activity,
  observe: Clock3,
  inspect: SearchCheck,
  inspection_result: ClipboardCheck,
  repair: Wrench,
  repair_start: Wrench,
  repair_complete: ClipboardCheck,
  comment: MessageSquare,
  close: CheckCircle2,
}
const formatTime = (value: string) =>
  new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Minsk',
  }).format(new Date(value))

export function AlarmCaseDialog({
  alarmId,
  onClose,
  onChanged,
}: {
  alarmId: string
  onClose: () => void
  onChanged: () => void
}) {
  const { user } = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  const [data, setData] = useState<AlarmCase | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [message, setMessage] = useState('')
  const [tab, setTab] = useState<'response' | 'history'>('response')
  const [action, setAction] = useState<Action | null>(null)
  const [form, setForm] = useState({
    note: '',
    conditionStatus: 'unknown',
    until: '',
    executorId: '',
    dueAt: '',
    outcome: 'no_fault',
    inspectionConfirmed: false,
    deviceId: '',
    equipment: '',
    substation: '',
    date: '',
    startTime: '',
    endTime: '',
    impact: '',
    resolution: 'without_repair',
    openWorkAcknowledged: false,
  })
  const heading = useRef<HTMLHeadingElement>(null)
  const ActionIcon = action ? actionIcons[action] : Activity
  const load = useCallback(async () => {
    try {
      setData(
        await apiFetch<AlarmCase>(
          `/alarms/${encodeURIComponent(alarmId)}/case`,
        ),
      )
      setError('')
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Не удалось загрузить обработку аварии',
      )
    } finally {
      setLoading(false)
    }
  }, [alarmId])
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(
    () =>
      connectRealtime((e) => {
        if (
          e.type === 'alarms:changed' ||
          e.type === 'repairs:changed' ||
          e.type === 'service-requests:changed'
        )
          void load()
      }),
    [load],
  )
  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
      element?.close()
    }
  }, [])
  function choose(next: Action) {
    setAction(next)
    setError('')
    setMessage('')
    setForm({
      note: '',
      conditionStatus: data?.alarm.conditionStatus ?? 'unknown',
      until: '',
      executorId: user?.id ?? '',
      dueAt: '',
      outcome: 'no_fault',
      inspectionConfirmed: false,
      deviceId: '',
      equipment: '',
      substation: '',
      date: '',
      startTime: '',
      endTime: '',
      impact: '',
      resolution:
        data?.alarm.conditionStatus === 'expected'
          ? 'expected'
          : data?.alarm.conditionStatus === 'invalid'
            ? 'invalid_signal'
            : data?.repair?.status === 'completed'
              ? 'repaired'
              : 'without_repair',
      openWorkAcknowledged: false,
    })
    window.setTimeout(() => heading.current?.focus(), 0)
  }
  async function run(kind: string, values: Record<string, unknown> = {}) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await apiFetch<AlarmCase>(
        `/alarms/${encodeURIComponent(alarmId)}/response`,
        { method: 'POST', json: { action: kind, ...values } },
      )
      setData(result)
      setAction(null)
      setMessage(result.history[0]?.title ?? 'Изменения сохранены')
      onChanged()
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Не удалось сохранить действие. Повторите попытку.',
      )
    } finally {
      setBusy(false)
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!action) return
    void run(action, {
      ...form,
      until: form.until ? `${form.until}:00+03:00` : undefined,
      dueAt: form.dueAt ? `${form.dueAt}:00+03:00` : undefined,
    })
  }
  const alarm = data?.alarm
  const closed = alarm?.status === 'Закрыта'
  const accepted = alarm?.status === 'Принята'
  const openWork = Boolean(
    (data?.repair && data.repair.status !== 'completed') ||
      (data?.inspection &&
        !['completed', 'cancelled'].includes(data.inspection.status)),
  )
  const canCloseSelected = Boolean(
    alarm && resolutionConditions[form.resolution] === alarm.conditionStatus,
  )
  return createPortal(
    <dialog
      className="ac-dialog"
      ref={dialog}
      aria-labelledby="alarm-case-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          const r = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose()
        }
      }}
    >
      <header className="ac-dialog-header">
        <div>
          <span className="ac-muted">Аварийное сообщение</span>
          <h2 id="alarm-case-title">{alarm?.title ?? 'Обработка сообщения'}</h2>
        </div>
        <button
          type="button"
          className="ac-icon"
          aria-label="Закрыть обработку аварии"
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      {loading ? (
        <p className="ac-feedback" role="status">
          Загружаем состояние и историю…
        </p>
      ) : null}
      {error ? (
        <div className="ac-feedback ac-feedback-error" role="alert">
          {error}
          {!data ? (
            <button
              type="button"
              className="ac-button"
              onClick={() => {
                void load()
              }}
            >
              Повторить загрузку
            </button>
          ) : null}
        </div>
      ) : null}
      {message ? (
        <p className="ac-feedback ac-feedback-success" role="status">
          {message}
        </p>
      ) : null}
      {data && alarm ? (
        <>
          <div className="ac-summary">
            <div>
              <strong className="ac-object-name">
                <BellRing size={18} aria-hidden="true" />
                {alarm.deviceValue ?? 'Объект не указан'}
              </strong>
              <p>{alarm.parameterLine || alarm.description}</p>
              <span className="ac-muted">
                Зафиксировано: {formatTime(alarm.occurredAt)}
              </span>
            </div>
            <div className="ac-summary-status">
              <span
                className={
                  alarm.priority === 'Критичная'
                    ? 'ac-priority ac-priority-critical'
                    : 'ac-priority'
                }
              >
                {alarm.priority}
              </span>
              <span>
                {closed
                  ? 'Обработка завершена'
                  : accepted
                    ? 'В обработке'
                    : 'Ожидает принятия'}
              </span>
            </div>
          </div>
          {tab === 'response' ? (
            <AlarmCaseJourney data={data} now={now} />
          ) : null}
          <nav className="ac-tabs" aria-label="Разделы аварийного сообщения">
            <button
              type="button"
              aria-current={tab === 'response' ? 'page' : undefined}
              onClick={() => setTab('response')}
            >
              <Signpost size={17} aria-hidden="true" />
              Обработка
            </button>
            <button
              type="button"
              aria-current={tab === 'history' ? 'page' : undefined}
              onClick={() => setTab('history')}
            >
              <Clock3 size={17} aria-hidden="true" />
              История действий ({data.history.length})
            </button>
          </nav>
          {tab === 'history' ? (
            <AlarmCaseHistory data={data} />
          ) : (
            <div className="ac-workspace">
              <aside className="ac-context">
                <h3>
                  <Activity size={18} aria-hidden="true" />
                  Состояние оборудования
                </h3>
                <strong
                  className={`ac-condition ac-condition-${alarm.conditionStatus}`}
                >
                  {alarm.conditionStatus === 'active' ? (
                    <AlertTriangle size={16} aria-hidden="true" />
                  ) : alarm.conditionStatus === 'unknown' ? (
                    <SearchCheck size={16} aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={16} aria-hidden="true" />
                  )}
                  {conditionLabels[alarm.conditionStatus]}
                </strong>
                <p>
                  {alarm.assessmentNote ||
                    'Проверьте актуальные показания и обстоятельства события.'}
                </p>
                {alarm.assessedAt ? (
                  <small className="ac-muted">
                    Оценка пользователя · {formatTime(alarm.assessedAt)}
                  </small>
                ) : null}
                <dl>
                  <div>
                    <dt>
                      <UserCheck size={15} aria-hidden="true" />
                      Ответственный за обработку
                    </dt>
                    <dd>{alarm.ownerName ?? 'Ещё не назначен'}</dd>
                  </div>
                  {alarm.observationUntil ? (
                    <div>
                      <dt>
                        <Clock3 size={15} aria-hidden="true" />
                        Повторная проверка
                      </dt>
                      <dd>
                        {formatTime(alarm.observationUntil)}
                        {new Date(alarm.observationUntil).getTime() < now &&
                        !closed ? (
                          <span className="ac-condition-active">
                            Срок проверки истёк
                          </span>
                        ) : null}
                      </dd>
                    </div>
                  ) : null}
                </dl>
                {alarm.deviceId ? (
                  <Link
                    className="ac-link"
                    to={`/devices/${encodeURIComponent(alarm.deviceId)}`}
                    onClick={onClose}
                  >
                    Открыть устройство
                  </Link>
                ) : null}
                <p className="ac-muted">
                  Принятие сообщения и завершение работ не означают, что
                  оборудование восстановлено.
                </p>
              </aside>
              <div className="ac-main">
                {!closed ? (
                  <AlarmSafetyBrief critical={alarm.priority === 'Критичная'} />
                ) : null}
                {closed ? (
                  <section className="ac-section ac-completed">
                    <CheckCircle2 size={22} />
                    <h3>
                      {alarm.resolution
                        ? resolutionLabels[alarm.resolution]
                        : 'Закрыто ранее'}
                    </h3>
                    <blockquote className="ac-staff-comment ac-staff-comment--dispatcher">
                      <strong>Комментарий диспетчера{data.history.find((item) => item.action === 'close')?.actorName ? ` · ${data.history.find((item) => item.action === 'close')!.actorName}` : ''}</strong><p>
                      {alarm.resolutionNote ||
                        'Основание завершения в старой записи не указано.'}
                    </p></blockquote>
                    {alarm.closedAt ? (
                      <p className="ac-muted">{formatTime(alarm.closedAt)}</p>
                    ) : null}
                  </section>
                ) : !accepted ? (
                  <section className="ac-section">
                    <h3>
                      <UserCheck size={19} aria-hidden="true" />
                      Принятие сообщения
                    </h3>
                    <p>
                      Примите его в обработку, затем оцените состояние и
                      выберите необходимые действия. Заявка и ремонт не
                      обязательны.
                    </p>
                    {data.permissions.respond ? (
                      <button
                        type="button"
                        className="ac-button ac-button-primary"
                        disabled={busy}
                        onClick={() => {
                          void run('accept')
                        }}
                      >
                        <UserCheck size={17} aria-hidden="true" />
                        Принять в обработку
                      </button>
                    ) : (
                      <p className="ac-muted">
                        Принять сообщение может ответственный сотрудник с
                        правами обработки аварий.
                      </p>
                    )}
                  </section>
                ) : !action ? (
                  <>
                    <section className="ac-section">
                      <h3>
                        <ShieldCheck size={19} aria-hidden="true" />
                        Оценка ситуации
                      </h3>
                      <p>
                        Проверьте оборудование и актуальные показания. Выберите
                        действие по результатам проверки.
                      </p>
                      {data.permissions.respond ? (
                        <div className="ac-actions">
                          <button
                            type="button"
                            className="ac-button ac-button-primary"
                            onClick={() => choose('assess')}
                          >
                            <Activity size={17} aria-hidden="true" />
                            Оценить состояние
                          </button>
                          <button
                            type="button"
                            className="ac-button"
                            onClick={() => choose('comment')}
                          >
                            <MessageSquare size={17} aria-hidden="true" />
                            Добавить комментарий
                          </button>
                        </div>
                      ) : null}
                    </section>
                    {data.permissions.respond ? (
                      <section className="ac-section">
                        <h3>
                          <Signpost size={19} aria-hidden="true" />
                          Дальнейшие действия
                        </h3>
                        <p>
                          Выберите подходящий путь. Наблюдение, осмотр и ремонт
                          назначаются по ситуации.
                        </p>
                        <div className="ac-decisions">
                          <button
                            type="button"
                            onClick={() => choose('observe')}
                          >
                            <Clock3 size={20} aria-hidden="true" />
                            <strong>Наблюдать</strong>
                            <span>Задать срок повторной проверки</span>
                          </button>
                          {!data.inspection ? (
                            <button
                              type="button"
                              onClick={() => choose('inspect')}
                            >
                              <SearchCheck size={20} aria-hidden="true" />
                              <strong>Назначить осмотр</strong>
                              <span>
                                Поручить проверку и записать её результат
                              </span>
                            </button>
                          ) : null}
                          {!data.repair ? (
                            <button
                              type="button"
                              onClick={() => choose('repair')}
                            >
                              <Wrench size={20} aria-hidden="true" />
                              <strong>Запланировать ремонт</strong>
                              <span>Выбрать работы, исполнителя и время</span>
                            </button>
                          ) : null}
                        </div>
                      </section>
                    ) : null}
                    {data.permissions.close ? (
                      <section className="ac-section ac-close-prompt">
                        <h3>
                          <ClipboardCheck size={19} aria-hidden="true" />
                          Контроль результата
                        </h3>
                        <p>
                          Завершите обработку с указанием результата и
                          основания. Активное или непроверенное отклонение
                          закрыть нельзя.
                        </p>
                        <button
                          type="button"
                          className="ac-button"
                          onClick={() => choose('close')}
                        >
                          Завершить обработку
                        </button>
                      </section>
                    ) : null}
                  </>
                ) : (
                  <form className="ac-section ac-form" onSubmit={submit}>
                    <h3 ref={heading} tabIndex={-1}>
                      <ActionIcon size={19} aria-hidden="true" />
                      {actionTitles[action]}
                    </h3>
                    <fieldset disabled={busy}>
                      {action === 'assess' ? (
                        <label>
                          Что подтверждено сейчас
                          <select
                            value={form.conditionStatus}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                conditionStatus: e.target.value,
                              })
                            }
                          >
                            {Object.entries(conditionLabels).map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>
                          <small>
                            Оценка сохраняется от вашего имени. Укажите, какие
                            показания или обстоятельства вы проверили.
                          </small>
                        </label>
                      ) : null}
                      {action === 'observe' ? (
                        <label>
                          Повторно проверить до (время Минска)
                          <input
                            required
                            type="datetime-local"
                            value={form.until}
                            onChange={(e) =>
                              setForm({ ...form, until: e.target.value })
                            }
                          />
                          <small>
                            Наблюдение не закрывает сообщение и не подтверждает
                            восстановление.
                          </small>
                        </label>
                      ) : null}
                      {action === 'inspect' || action === 'repair' ? (
                        <label>
                          Ответственный исполнитель
                          <select
                            required
                            value={form.executorId}
                            onChange={(e) =>
                              setForm({ ...form, executorId: e.target.value })
                            }
                          >
                            <option value="">Выберите сотрудника</option>
                            {data.assignees.map((person) => (
                              <option key={person.id} value={person.id}>
                                {person.fullName}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      {action === 'inspect' ? (
                        <label>
                          Срок осмотра (время Минска)
                          <input
                            type="datetime-local"
                            required
                            value={form.dueAt}
                            onChange={(e) =>
                              setForm({ ...form, dueAt: e.target.value })
                            }
                          />
                        </label>
                      ) : null}
                      {action === 'inspection_result' ? (
                        <>
                          <label>
                            Результат
                            <select
                              value={form.outcome}
                              onChange={(e) =>
                                setForm({ ...form, outcome: e.target.value })
                              }
                            >
                              <option value="no_fault">
                                Неисправность не обнаружена
                              </option>
                              <option value="fault_found">
                                Выявлена неисправность
                              </option>
                              <option value="uncertain">
                                Нужна дополнительная диагностика
                              </option>
                            </select>
                          </label>
                          <label className="ac-check">
                            <input
                              type="checkbox"
                              required
                              checked={form.inspectionConfirmed}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  inspectionConfirmed: e.target.checked,
                                })
                              }
                            />
                            Подтверждаю выполнение осмотра и проверку показаний
                          </label>
                          <p className="ac-muted">
                            Результат осмотра сохраняется в заявке. Он не
                            закрывает аварию и не является электронной подписью
                            акта.
                          </p>
                        </>
                      ) : null}
                      {action === 'repair' ? (
                        <>
                          <RepairEquipmentSelect substation={form.substation} deviceId={form.deviceId}
                            onChange={(selection) => setForm({ ...form, ...selection })} />
                          <label>
                            Дата работ
                            <input
                              type="date"
                              required
                              value={form.date}
                              onChange={(e) =>
                                setForm({ ...form, date: e.target.value })
                              }
                            />
                          </label>
                          <div className="ac-fields">
                            <label>
                              Начало (Минск)
                              <input
                                type="time"
                                required
                                value={form.startTime}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    startTime: e.target.value,
                                  })
                                }
                              />
                            </label>
                            <label>
                              Окончание (Минск)
                              <input
                                type="time"
                                required
                                value={form.endTime}
                                onChange={(e) =>
                                  setForm({ ...form, endTime: e.target.value })
                                }
                              />
                            </label>
                          </div>
                          <label>
                            Влияние работ на систему
                            <textarea
                              required
                              minLength={3}
                              maxLength={1000}
                              value={form.impact}
                              onChange={(e) =>
                                setForm({ ...form, impact: e.target.value })
                              }
                            />
                            <small>
                              Укажите фактические ограничения. Отключение не
                              подставляется автоматически.
                            </small>
                          </label>
                        </>
                      ) : null}
                      {action === 'close' ? (
                        <>
                          <label>
                            Результат обработки
                            <select
                              value={form.resolution}
                              onChange={(e) =>
                                setForm({ ...form, resolution: e.target.value })
                              }
                            >
                              {Object.entries(resolutionLabels).map(
                                ([value, label]) => (
                                  <option key={value} value={value}>
                                    {label}
                                  </option>
                                ),
                              )}
                            </select>
                          </label>
                          {!canCloseSelected ? (
                            <div className="ac-warning">
                              <AlertTriangle size={16} />
                              <p>
                                Для этого результата сначала зафиксируйте
                                состояние «
                                {
                                  conditionLabels[
                                    resolutionConditions[
                                      form.resolution
                                    ] as keyof typeof conditionLabels
                                  ]
                                }
                                ».
                              </p>
                              <button
                                type="button"
                                className="ac-button"
                                onClick={() => choose('assess')}
                              >
                                Оценить состояние
                              </button>
                            </div>
                          ) : null}
                          {openWork ? (
                            <label className="ac-check">
                              <input
                                required
                                type="checkbox"
                                checked={form.openWorkAcknowledged}
                                onChange={(e) =>
                                  setForm({
                                    ...form,
                                    openWorkAcknowledged: e.target.checked,
                                  })
                                }
                              />
                              Связанные работы остаются открытыми как
                              самостоятельные задачи. Подтверждаю, что это
                              допустимо при указанном результате обработки.
                            </label>
                          ) : null}
                        </>
                      ) : null}
                      <label>
                        {action === 'assess'
                          ? 'На чём основана оценка'
                          : action === 'close'
                            ? 'Что сделано и чем подтверждён результат'
                            : action === 'repair'
                              ? 'Причина и состав работ'
                              : action === 'inspect'
                                ? 'Что необходимо проверить'
                                : 'Комментарий / результат'}
                        <textarea
                          required
                          minLength={action === 'comment' ? 3 : 10}
                          maxLength={4000}
                          rows={4}
                          value={form.note}
                          onChange={(e) =>
                            setForm({ ...form, note: e.target.value })
                          }
                        />
                        <small>
                          Опишите факты и выполненные действия. Запись попадёт в
                          историю.
                        </small>
                      </label>
                      <div className="ac-actions">
                        <button
                          type="submit"
                          className="ac-button ac-button-primary"
                          disabled={
                            busy || (action === 'close' && !canCloseSelected)
                          }
                        >
                          {busy
                            ? 'Сохранение…'
                            : action === 'close'
                              ? 'Зафиксировать результат и завершить'
                              : 'Сохранить действие'}
                        </button>
                        <button
                          type="button"
                          className="ac-button"
                          onClick={() => setAction(null)}
                        >
                          Отмена
                        </button>
                      </div>
                    </fieldset>
                  </form>
                )}
                {data.inspection ? (
                  <section className="ac-section">
                    <h3>
                      <SearchCheck size={19} aria-hidden="true" />
                      Осмотр · {data.inspection.number}
                    </h3>
                    <p>
                      {data.inspection.executor} · {data.inspection.dueLabel}
                    </p>
                    <p>
                      {data.inspection.status === 'completed'
                        ? 'Осмотр завершён'
                        : data.inspection.status === 'cancelled'
                          ? 'Осмотр отменён'
                          : 'Ожидается результат осмотра'}
                    </p>
                    {data.inspection.act.inspectionNote ? (
                      <blockquote className="ac-staff-comment"><strong>Результат осмотра · {data.inspection.executor}</strong><p>{data.inspection.act.inspectionNote}</p></blockquote>
                    ) : null}
                    {!closed &&
                    accepted &&
                    data.permissions.respond &&
                    !['completed', 'cancelled'].includes(
                      data.inspection.status,
                    ) &&
                    !action ? (
                      <button
                        type="button"
                        className="ac-button"
                        onClick={() => choose('inspection_result')}
                      >
                        Записать результат осмотра
                      </button>
                    ) : null}
                  </section>
                ) : null}
                {data.repair ? (
                  <section className="ac-section">
                    <h3>
                      <Wrench size={19} aria-hidden="true" />
                      Связанный ремонт
                    </h3>
                    <p>
                      <strong>{data.repair.equipment}</strong> ·{' '}
                      {data.repair.substation}
                    </p>
                    <p>
                      {data.repair.date} · {data.repair.startTime}–
                      {data.repair.endTime} ·{' '}
                      {data.repair.executorName ?? 'Исполнитель не назначен'}
                    </p>
                    <p>
                      {data.repair.status === 'completed'
                        ? 'Работы завершены'
                        : data.repair.status === 'in-progress'
                          ? 'Работы выполняются'
                          : 'Работы запланированы'}
                    </p>
                    <p>{data.repair.impact}</p>
                    {data.repair.comments?.map((comment) => (
                      <blockquote className="ac-staff-comment" key={comment.id}><strong>Комментарий к ремонту · {comment.authorName}</strong><p>{comment.message}</p><small>{formatTime(comment.createdAt)}</small></blockquote>
                    ))}
                    {data.history.filter((item) => item.action === 'repair_complete').slice(0, 1).map((item) => (
                      <blockquote className="ac-staff-comment" key={item.id}><strong>Результат ремонта · {item.actorName}</strong><p>{item.description}</p><small>{formatTime(item.occurredAt)}</small></blockquote>
                    ))}
                    {!closed &&
                    accepted &&
                    data.permissions.respond &&
                    !action &&
                    data.repair.status !== 'completed' ? (
                      <button
                        type="button"
                        className="ac-button"
                        onClick={() =>
                          choose(
                            data.repair!.status === 'planned'
                              ? 'repair_start'
                              : 'repair_complete',
                          )
                        }
                      >
                        {data.repair.status === 'planned'
                          ? 'Начать ремонт'
                          : 'Завершить работы'}
                      </button>
                    ) : null}
                  </section>
                ) : null}
              </div>
            </div>
          )}
        </>
      ) : null}
    </dialog>,
    document.body,
  )
}
