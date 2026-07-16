import { figmaAssets } from '../../../shared/config/figma-assets'
import type { SystemEvent } from '../model/events'

type EventCardProps = {
  event: SystemEvent
}

export function EventCard({ event }: EventCardProps) {
  return (
    <article className={`event-card event-card--${event.accent}`}>
      <div className="event-card__icon">
        <img alt="" src={figmaAssets.events.user} />
      </div>

      <div className="event-card__content">
        <div className="event-card__meta">
          <strong>{event.time}</strong>
          <span>{event.date}</span>
          <span className="event-card__badge">{event.severity}</span>
        </div>

        <h3>{event.title}</h3>

        <div className="event-card__details">
          {event.deviceLabel && event.deviceValue ? (
            <p>
              <span>{event.deviceLabel}</span>
              <a href="/devices">{event.deviceValue}</a>
            </p>
          ) : null}
          {event.parameterLine ? <p>{event.parameterLine}</p> : null}
          {event.description ? <p>{event.description}</p> : null}
          {event.userLine ? <p>{event.userLine}</p> : null}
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

        {event.actions?.length ? (
          <div className="event-card__actions">
            {event.actions.map((action, index) => (
              <button
                className={
                  index === 0
                    ? 'event-card__button event-card__button--primary'
                    : 'event-card__button'
                }
                key={action}
                type="button"
              >
                {action}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  )
}
