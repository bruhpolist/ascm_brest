import { useState } from 'react'
import {
  Activity,
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  MessageSquare,
  SearchCheck,
  UserCheck,
  Wrench,
} from 'lucide-react'
import {
  conditionLabels,
  resolutionLabels,
  type AlarmCase,
} from '../model/alarm-case'

const dateTime = (value: string) =>
  new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Minsk',
  }).format(new Date(value))
type HistoryItem = AlarmCase['history'][number]
function appearance(item: HistoryItem) {
  if (item.action === 'closed' || item.action === 'close')
    return {
      icon: CheckCircle2,
      tone: 'green',
      label: 'Завершение',
      group: 'assessment',
    }
  if (item.action === 'confirmed' || item.action === 'accept')
    return {
      icon: UserCheck,
      tone: 'blue',
      label: 'Принятие',
      group: 'assessment',
    }
  if (item.action === 'assess')
    return {
      icon: Activity,
      tone:
        item.details?.conditionStatus === 'active'
          ? 'red'
          : item.details?.conditionStatus === 'restored'
            ? 'green'
            : 'amber',
      label: 'Оценка состояния',
      group: 'assessment',
    }
  if (item.action === 'observe')
    return { icon: Clock3, tone: 'amber', label: 'Наблюдение', group: 'work' }
  if (item.action === 'inspection_result')
    return {
      icon: ClipboardCheck,
      tone: 'violet',
      label: 'Результат осмотра',
      group: 'work',
    }
  if (item.action === 'inspect' || item.action === 'service_request_created')
    return {
      icon: SearchCheck,
      tone: 'violet',
      label: 'Осмотр / заявка',
      group: 'work',
    }
  if (item.action.startsWith('repair'))
    return {
      icon: Wrench,
      tone: item.action === 'repair_complete' ? 'green' : 'amber',
      label: 'Работы',
      group: 'work',
    }
  if (item.action === 'comment')
    return {
      icon: MessageSquare,
      tone: 'slate',
      label: 'Комментарий',
      group: 'comment',
    }
  if (item.action === 'created' || item.action === 'detected')
    return {
      icon: BellRing,
      tone: 'red',
      label: 'Обнаружение',
      group: 'signal',
    }
  return { icon: Activity, tone: 'blue', label: 'Событие', group: 'signal' }
}
function facts(item: HistoryItem) {
  const d = item.details ?? {}
  const result: string[] = []
  const condition =
    conditionLabels[d.conditionStatus as keyof typeof conditionLabels]
  const resolution =
    resolutionLabels[d.resolution as keyof typeof resolutionLabels]
  if (condition) result.push(condition)
  if (resolution) result.push(resolution)
  if (d.source === 'manual' || d.assessmentSource === 'manual')
    result.push('Оценка пользователя')
  if (typeof d.until === 'string' && Number.isFinite(Date.parse(d.until)))
    result.push('Проверить до ' + dateTime(d.until))
  if (typeof d.dueAt === 'string' && Number.isFinite(Date.parse(d.dueAt)))
    result.push('Срок осмотра: ' + dateTime(d.dueAt))
  if (typeof d.number === 'string') result.push(d.number)
  if (d.outcome === 'no_fault') result.push('Неисправность не обнаружена')
  if (d.outcome === 'fault_found') result.push('Выявлена неисправность')
  if (d.outcome === 'uncertain') result.push('Нужна дополнительная диагностика')
  if (d.openWorkAcknowledged === true)
    result.push('Открытые работы продолжаются отдельно')
  return result
}

export function AlarmCaseHistory({ data }: { data: AlarmCase }) {
  const [newest, setNewest] = useState(true)
  const [filter, setFilter] = useState('all')
  // Detection is a real timestamp from the alarm; it is not an invented user action.
  const hasDetection = data.history.some((item) =>
    ['created', 'detected'].includes(item.action),
  )
  const entries: HistoryItem[] = hasDetection
    ? data.history
    : [
        ...data.history,
        {
          id: 'alarm-detection',
          action: 'detected',
          title: 'Аварийное сообщение зарегистрировано',
          description: data.alarm.parameterLine || data.alarm.description,
          actorName: '',
          actorRole: '',
          occurredAt: data.alarm.occurredAt,
        },
      ]
  const sorted = entries
    .filter((item) => filter === 'all' || appearance(item).group === filter)
    .sort(
      (a, b) =>
        (Date.parse(a.occurredAt) - Date.parse(b.occurredAt)) *
        (newest ? -1 : 1),
    )
  const OrderIcon = newest ? ArrowDownWideNarrow : ArrowUpWideNarrow
  return (
    <section className="ac-history-panel" aria-label="Хронология аварии">
      <header className="ac-history-heading">
        <div>
          <h3>
            <Clock3 size={18} aria-hidden="true" />
            Хронология аварии
          </h3>
          <p>
            От сигнала до результата: кто, когда и что сделал. Время Минска.
          </p>
        </div>
        <button
          className="ac-button"
          type="button"
          onClick={() => setNewest(!newest)}
        >
          <OrderIcon size={16} aria-hidden="true" />
          {newest ? 'Сначала новые' : 'Сначала ранние'}
        </button>
      </header>
      <div
        className="ac-history-filters"
        role="group"
        aria-label="Тип событий истории"
      >
        {[
          ['all', 'Все события'],
          ['assessment', 'Оценка и итог'],
          ['work', 'Осмотры и работы'],
          ['comment', 'Комментарии'],
        ].map(([id, label]) => (
          <button
            type="button"
            key={id}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <ol className="ac-history">
        {sorted.map((item, index) => {
          const { icon: Icon, tone, label } = appearance(item)
          const chips = facts(item)
          return (
            <li
              key={item.id}
              className={`ac-event ac-event-${tone}${index === 0 ? ' ac-event-latest' : ''}`}
            >
              <span className="ac-event-node" aria-hidden="true">
                <Icon size={15} />
              </span>
              <article className="ac-event-card">
                <div className="ac-event-meta">
                  <span className="ac-event-kind">
                    <Icon size={14} aria-hidden="true" />
                    {label}
                  </span>
                  <time dateTime={item.occurredAt}>
                    {dateTime(item.occurredAt)}
                  </time>
                </div>
                <h4>{item.title}</h4>
                {item.description ? (
                  <p className="ac-event-description">{item.description}</p>
                ) : null}
                {chips.length ? (
                  <ul className="ac-event-facts" aria-label="Данные действия">
                    {chips.map((chip) => (
                      <li key={chip}>{chip}</li>
                    ))}
                  </ul>
                ) : null}
                <footer>
                  {item.actorName ? (
                    <>
                      <UserCheck size={14} aria-hidden="true" />
                      <strong>{item.actorName}</strong>
                      {item.actorRole ? <span>{item.actorRole}</span> : null}
                    </>
                  ) : (
                    <>
                      <BellRing size={14} aria-hidden="true" />
                      <span>
                        {item.action === 'detected'
                          ? 'Регистрация сообщения · автор не указан'
                          : 'Автор не указан в записи'}
                      </span>
                    </>
                  )}
                </footer>
              </article>
            </li>
          )
        })}
      </ol>
      {!sorted.length ? (
        <p className="ac-history-empty">
          <MessageSquare size={20} aria-hidden="true" />В этой категории пока
          нет событий.
        </p>
      ) : null}
    </section>
  )
}
