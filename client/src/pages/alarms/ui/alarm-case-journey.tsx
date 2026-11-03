import {
  BellRing,
  Check,
  ClipboardCheck,
  ShieldCheck,
  Signpost,
  UserCheck,
} from 'lucide-react'
import type { AlarmCase } from '../model/alarm-case'

export function AlarmCaseJourney({
  data,
  now,
}: {
  data: AlarmCase
  now: number
}) {
  const { alarm, inspection, repair } = data
  const closed = alarm.status === 'Закрыта'
  const accepted = alarm.status === 'Принята' || closed
  const workActive = Boolean(
    (inspection && !['completed', 'cancelled'].includes(inspection.status)) ||
      (repair && repair.status !== 'completed'),
  )
  const workFinished =
    inspection?.status === 'completed' || repair?.status === 'completed'
  const phase = closed
    ? 3
    : !accepted
      ? 0
      : workActive ||
          (alarm.observationUntil && Date.parse(alarm.observationUntil) > now)
        ? 2
        : workFinished
          ? 3
          : alarm.conditionStatus === 'unknown'
            ? 1
            : alarm.conditionStatus === 'active'
              ? 2
              : 3
  const steps = [
    {
      icon: UserCheck,
      title: 'Принять',
      text: accepted
        ? alarm.ownerName || 'Сообщение принято'
        : 'Назначить ответственного',
      done: accepted,
    },
    {
      icon: ShieldCheck,
      title: 'Оценить ситуацию',
      text: alarm.assessedAt
        ? 'Оценка записана'
        : 'Проверить состояние и риски',
      done: Boolean(alarm.assessedAt),
    },
    {
      icon: Signpost,
      title: 'Выбрать действия',
      text: workActive
        ? 'Есть незавершённые работы'
        : workFinished
          ? 'Работы завершены'
          : alarm.observationUntil
            ? Date.parse(alarm.observationUntil) > now
              ? 'Назначено наблюдение'
              : 'Наступил срок проверки'
            : closed
              ? 'Решено без назначения работ'
              : 'Осмотр и ремонт по необходимости',
      done: closed || Boolean(workFinished && !workActive),
    },
    {
      icon: ClipboardCheck,
      title: 'Проверить итог',
      text: closed
        ? 'Результат зафиксирован'
        : 'Подтвердить результат и завершить',
      done: closed,
    },
  ]
  const next = !accepted
    ? 'Примите сообщение: в карточке появится ответственный за обработку.'
    : workActive
      ? 'Проверьте выполнение назначенных работ. Их завершение не закрывает аварию.'
      : alarm.observationUntil && Date.parse(alarm.observationUntil) > now
        ? 'Наблюдение продолжается. Повторно проверьте показания к указанному сроку; если ситуация изменилась, запишите новую оценку сейчас.'
        : workFinished && alarm.conditionStatus === 'unknown'
          ? 'Работы завершены. Теперь повторно оцените состояние оборудования.'
          : alarm.conditionStatus === 'unknown'
            ? 'Сверьте сигнал с актуальными показаниями и зафиксируйте оценку состояния.'
            : alarm.conditionStatus === 'active'
              ? 'Отклонение сохраняется. Выберите наблюдение, осмотр или ремонт по ситуации.'
              : 'Укажите итог и основание завершения. При необходимости продолжите наблюдение.'
  return (
    <section className="ac-journey" aria-label="Маршрут обработки аварии">
      <ol>
        {steps.map(({ icon: Icon, title, text, done }, i) => (
          <li
            key={title}
            className={done ? 'is-done' : phase === i ? 'is-current' : ''}
            aria-current={!closed && phase === i ? 'step' : undefined}
          >
            <span className="ac-step-symbol">
              {done ? (
                <Check size={18} aria-hidden="true" />
              ) : (
                <Icon size={18} aria-hidden="true" />
              )}
            </span>
            <div>
              <strong>{title}</strong>
              <span>{text}</span>
              {!closed && phase === i ? <small>Текущий этап</small> : null}
            </div>
          </li>
        ))}
      </ol>
      {!closed ? (
        <p className="ac-next">
          <BellRing size={16} aria-hidden="true" />
          <span>
            <strong>Следующий шаг.</strong> {next}
          </span>
        </p>
      ) : null}
    </section>
  )
}

export function AlarmSafetyBrief({ critical }: { critical: boolean }) {
  return (
    <details className="ac-safety" open={critical ? true : undefined}>
      <summary>
        <ShieldCheck size={18} aria-hidden="true" />
        <span>Безопасность и оперативное реагирование</span>
      </summary>
      <ul>
        <li>
          <strong>Оцените угрозу.</strong> Есть ли опасность для людей, признаки
          пожара или риск развития нарушения?
        </li>
        <li>
          <strong>Действуйте по инструкции объекта.</strong> При угрозе сообщите
          ответственному оперативному персоналу; меры безопасности и
          переключения выполняет уполномоченный персонал.
        </li>
        <li>
          <strong>Сохраните факты.</strong> В оценке или комментарии укажите,
          кому сообщили, что проверено и какие меры выполнены.
        </li>
      </ul>
      <p>
        Карточка ведёт учёт действий. Она не отправляет диспетчерские команды и
        не подтверждает безопасность по телеметрии.
      </p>
    </details>
  )
}
