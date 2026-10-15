import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Clock3, UserRound, X } from 'lucide-react'
import type { AlarmTimelineItem, SystemEvent } from '../model/events'

type AlarmTimelineModalProps = {
  event: SystemEvent
  onClose: () => void
}

const timelineLabels: Record<AlarmTimelineItem['status'], string> = {
  assigned: 'В работе',
  closed: 'Закрыта',
  confirmed: 'Подтверждена',
  created: 'Создана',
  device_action: 'Команда',
  priority_changed: 'Приоритет',
  repair_planned: 'Ремонт',
  request_created: 'Заявка',
}

export function AlarmTimelineModal({ event, onClose }: AlarmTimelineModalProps) {
  const timeline = event.timeline ?? []
  const [isClosing, setClosing] = useState(false)
  const lastActionDate = event.lastActionDate ?? event.date
  const lastActionTime = event.lastActionTime ?? event.time

  const requestClose = useCallback(() => {
    setClosing(true)
    window.setTimeout(onClose, 180)
  }, [onClose])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const closeOnEscape = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === 'Escape') {
        requestClose()
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose, requestClose])

  return createPortal(
    <div
      className={
        isClosing
          ? 'alarm-timeline-modal-overlay alarm-timeline-modal-overlay--closing'
          : 'alarm-timeline-modal-overlay'
      }
      onMouseDown={requestClose}
    >
      <section
        aria-label="История действий по аварии"
        className={
          isClosing
            ? 'alarm-timeline-modal alarm-timeline-modal--closing'
            : 'alarm-timeline-modal'
        }
        onMouseDown={(mouseEvent) => mouseEvent.stopPropagation()}
      >
        <header className="alarm-timeline-modal__header">
          <div>
            <span>История аварии</span>
            <h2>{event.title}</h2>
            <p>
              {event.deviceValue ? `${event.deviceLabel ?? 'Объект:'} ${event.deviceValue}` : 'Событие системы'}
            </p>
          </div>

          <button aria-label="Закрыть историю аварии" onClick={requestClose} type="button">
            <X aria-hidden="true" size={22} strokeWidth={2} />
          </button>
        </header>

        <div className="alarm-timeline-modal__summary">
          <div>
            <span>Текущий статус</span>
            <strong>{event.status}</strong>
          </div>
          <div>
            <span>Тип события</span>
            <strong>{event.severity}</strong>
          </div>
          <div>
            <span>Последнее действие</span>
            <strong>{lastActionDate}, {lastActionTime}</strong>
          </div>
        </div>

        <ol className="alarm-timeline">
          {timeline.map((item, index) => (
            <li className={`alarm-timeline__item alarm-timeline__item--${item.status}`} key={item.id}>
              <div className="alarm-timeline__rail">
                <span className="alarm-timeline__dot">
                  {item.status === 'created' ? (
                    <Clock3 aria-hidden="true" size={15} strokeWidth={2} />
                  ) : (
                    <CheckCircle2 aria-hidden="true" size={15} strokeWidth={2} />
                  )}
                </span>
                {index < timeline.length - 1 ? <span className="alarm-timeline__line" /> : null}
              </div>

              <article className="alarm-timeline__card">
                <div className="alarm-timeline__top">
                  <div>
                    <span className="alarm-timeline__label">{timelineLabels[item.status]}</span>
                    <h3>{item.title}</h3>
                  </div>
                  <time>{item.date}, {item.time}</time>
                </div>

                <p>{item.description}</p>

                <div className="alarm-timeline__actor">
                  <UserRound aria-hidden="true" size={15} strokeWidth={2} />
                  <span>{item.actor}</span>
                  <em>{item.role}</em>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </section>
    </div>,
    document.body,
  )
}
