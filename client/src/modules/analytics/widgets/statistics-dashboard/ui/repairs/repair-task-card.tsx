import { CalendarDays, CheckCircle2, Clock3, MessageCircle, Trash2, Wrench } from 'lucide-react'
import type { KeyboardEvent, MouseEvent } from 'react'
import type { RepairPriority, RepairStatus, RepairTask } from '../../model/statistics-data'

type RepairTaskCardProps = {
  onConfirm: (repair: RepairTask) => void
  onDelete: (repair: RepairTask) => void
  onEdit: (repair: RepairTask) => void
  onOpenDetails: (repair: RepairTask) => void
  onSetStatus: (repair: RepairTask, status: RepairStatus) => void
  repair: RepairTask
}

const priorityTone: Record<RepairPriority, string> = {
  Высокий: 'orange',
  Критический: 'red',
  Низкий: 'green',
  Средний: 'yellow',
}

export function RepairTaskCard({ onConfirm, onDelete, onEdit, onOpenDetails, onSetStatus, repair }: RepairTaskCardProps) {
  const isCompleted = repair.status === 'completed'
  const isCompact = repair.status === 'in-progress' || repair.status === 'completed'

  function stopCardClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
  }

  function handleCardKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpenDetails(repair)
    }
  }

  if (isCompact) {
    const StatusIcon = isCompleted ? CheckCircle2 : Wrench
    const statusLabel = isCompleted ? 'Завершено' : 'В работе'
    const statusTone = isCompleted ? 'green' : 'yellow'

    return (
      <article className="repair-task-card repair-task-card--compact" onClick={() => onOpenDetails(repair)} onKeyDown={handleCardKeyDown} role="button" tabIndex={0}>
        <header className="repair-task-card__compact-header">
          <div className="repair-task-card__title">
            <span className={`repair-task-card__icon repair-task-card__icon--${statusTone}`}>
              <StatusIcon aria-hidden="true" size={20} strokeWidth={2} />
            </span>
            <div>
              <div className="repair-task-card__compact-title-row">
                <strong>
                  {repair.equipment}
                  <span>•</span>
                  {repair.repairType}
                </strong>
                <span className={`repair-task-card__status-badge repair-task-card__status-badge--${statusTone}`}>
                  {statusLabel}
                </span>
                <span className="repair-task-card__comments">
                  {repair.commentsCount ?? 0}
                  <MessageCircle aria-hidden="true" size={18} strokeWidth={2} />
                </span>
              </div>
              <p>
                Исполнитель: <strong>{repair.executorName ?? 'Не назначен'}</strong>
              </p>
              <p>{repair.substation} • {repair.date} • {repair.duration}</p>
            </div>
          </div>
          <div className="repair-task-card__compact-actions">
            {isCompleted ? (
              <span className="repair-task-card__priority repair-task-card__priority--green">Успешно</span>
            ) : (
              <>
                <button className="repair-task-card__button" onClick={(event) => { stopCardClick(event); onSetStatus(repair, 'planned') }} type="button">
                  В запланированные
                </button>
                <button className="repair-task-card__button repair-task-card__button--primary" onClick={(event) => { stopCardClick(event); onSetStatus(repair, 'completed') }} type="button">
                  Завершить
                </button>
                <button className="repair-task-card__button" onClick={(event) => { stopCardClick(event); onEdit(repair) }} type="button">
                  Редактировать
                </button>
              </>
            )}
            {isCompleted ? (
              <button className="repair-task-card__button" onClick={(event) => { stopCardClick(event); onSetStatus(repair, 'in-progress') }} type="button">
                Вернуть в работу
              </button>
            ) : null}
            <button className="repair-task-card__button" onClick={(event) => { stopCardClick(event); onDelete(repair) }} type="button">
              <Trash2 aria-hidden="true" size={14} strokeWidth={2} />
              Удалить
            </button>
          </div>
        </header>

        <p className="repair-task-card__compact-description">{repair.reason}</p>
      </article>
    )
  }

  return (
    <article className="repair-task-card" onClick={() => onOpenDetails(repair)} onKeyDown={handleCardKeyDown} role="button" tabIndex={0}>
      <header className="repair-task-card__header">
        <div className="repair-task-card__title">
          <span className={`repair-task-card__icon repair-task-card__icon--${priorityTone[repair.priority]}`}>
            {isCompleted ? <Wrench aria-hidden="true" size={20} strokeWidth={2} /> : <Wrench aria-hidden="true" size={20} strokeWidth={2} />}
          </span>
          <div>
            <div className="repair-task-card__title-line">
              <strong>
                {repair.equipment}
                <span>•</span>
                {repair.repairType}
              </strong>
              <span className="repair-task-card__comments">
                {repair.commentsCount ?? 0}
                <MessageCircle aria-hidden="true" size={18} strokeWidth={2} />
              </span>
            </div>
            <p>{repair.substation}</p>
          </div>
        </div>
        <span className={`repair-task-card__priority repair-task-card__priority--${priorityTone[repair.priority]}`}>
          {isCompleted ? 'Успешно' : repair.priority === 'Высокий' ? 'Высокий приоритет' : repair.priority === 'Средний' ? 'Средний приоритет' : repair.priority}
        </span>
      </header>

      <div className="repair-task-card__meta">
        <div>
          <span>Дата</span>
          <p>
            <CalendarDays aria-hidden="true" size={16} strokeWidth={2} />
            {repair.date}
          </p>
        </div>
        <div>
          <span>Длительность</span>
          <p>
            <Clock3 aria-hidden="true" size={16} strokeWidth={2} />
            {repair.duration}
          </p>
        </div>
        <div>
          <span>Время на ремонт</span>
          <p className="repair-task-card__time">{repair.time}</p>
        </div>
      </div>

      <div className="repair-task-card__details">
        <p>
          Причина: <strong>{repair.reason}</strong>
        </p>
        <p>
          Влияние на систему: <strong>{repair.impact}</strong>
        </p>
      </div>

      {!isCompleted ? (
        <div className="repair-task-card__actions">
          <button className="repair-task-card__button repair-task-card__button--primary" onClick={(event) => { stopCardClick(event); onConfirm(repair) }} type="button">
            Подтвердить
          </button>
          <button className="repair-task-card__button" onClick={(event) => { stopCardClick(event); onEdit(repair) }} type="button">
            Редактировать
          </button>
          <button className="repair-task-card__button" onClick={(event) => { stopCardClick(event); onDelete(repair) }} type="button">
            <Trash2 aria-hidden="true" size={14} strokeWidth={2} />
            Удалить
          </button>
        </div>
      ) : null}
    </article>
  )
}
