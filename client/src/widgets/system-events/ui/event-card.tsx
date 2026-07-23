import { AlertTriangle, History, LogIn, Radio, User, WifiOff } from 'lucide-react'
import type { SystemEvent } from '../model/events'

type EventCardProps = {
  event: SystemEvent
  isActionPending?: boolean
  onAction?: (event: SystemEvent, action: string) => void
  onOpenTimeline?: (event: SystemEvent) => void
}

export function EventCard({ event, isActionPending = false, onAction, onOpenTimeline }: EventCardProps) {
  const displayDate = event.lastActionDate ?? event.date
  const displayTime = event.lastActionTime ?? event.time
  const EventIcon =
    event.accent === 'red'
      ? AlertTriangle
      : event.accent === 'yellow'
        ? WifiOff
        : event.severity === 'Аутентификация'
          ? LogIn
          : Radio

  return (
    <article className={`event-card event-card--${event.accent}`}>
      <div className="event-card__icon">
        <EventIcon aria-hidden="true" size={20} strokeWidth={2} />
      </div>

      <div className="event-card__content">
        <div className="event-card__meta">
          <strong>{displayTime}</strong>
          <span>{displayDate}</span>
          <span className="event-card__badge">{event.severity}</span>
        </div>

        <h3>{event.title}</h3>

        <div className="event-card__details">
          {event.deviceLabel && event.deviceValue ? (
            <p className="event-card__line">
              <span className="event-card__line-icon">⚙</span>
              <span>{event.deviceLabel}</span>
              <a href="/devices">{event.deviceValue}</a>
            </p>
          ) : null}
          {event.parameterLine ? <p>{event.parameterLine}</p> : null}
          {event.description ? <p>{event.description}</p> : null}
          {event.userLine ? (
            <p className="event-card__line">
              <User aria-hidden="true" size={14} strokeWidth={2} />
              <span>{event.userLine}</span>
            </p>
          ) : null}
          {event.workplaceLine ? <p>{event.workplaceLine}</p> : null}
        </div>

        <div className="event-card__statuses">
          <span>Статус:</span>
          <span className="event-card__status">{event.status}</span>
          {event.acknowledgement ? (
            <span className="event-card__status event-card__status--muted">
              {event.acknowledgement}
            </span>
          ) : null}
        </div>

        {event.actions?.length || event.timeline?.length ? (
          <div className="event-card__actions">
            {event.actions?.map((action, index) => (
              <button
                className={
                  index === 0
                    ? 'event-card__button event-card__button--primary'
                    : 'event-card__button'
                }
                disabled={isActionPending}
                key={action}
                onClick={() => onAction?.(event, action)}
                type="button"
              >
                {action}
              </button>
            ))}
            {event.timeline?.length ? (
              <button
                className="event-card__button event-card__button--timeline"
                onClick={() => onOpenTimeline?.(event)}
                type="button"
              >
                <History aria-hidden="true" size={16} strokeWidth={2} />
                История
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  )
}
