import type { SystemEvent } from '../model/events'

type EventCardProps = {
  event: SystemEvent
  isActionPending?: boolean
  onAction?: (event: SystemEvent, action: string) => void
  onOpenTimeline?: (event: SystemEvent) => void
}

type SvgIconProps = {
  size?: number
  strokeWidth?: number
}

function AlertTriangleIcon({ size = 20, strokeWidth = 2 }: SvgIconProps) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size} xmlns="http://www.w3.org/2000/svg">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M12 9v4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M12 17h.01" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
    </svg>
  )
}

function WifiIcon({ size = 20, strokeWidth = 2 }: SvgIconProps) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size} xmlns="http://www.w3.org/2000/svg">
      <path d="M5 13a10 10 0 0 1 14 0" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M2 8.82a15 15 0 0 1 20 0" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M12 20h.01" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
    </svg>
  )
}

function WifiOffIcon({ size = 20, strokeWidth = 2 }: SvgIconProps) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size} xmlns="http://www.w3.org/2000/svg">
      <path d="M12 20h.01" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M2 8.82a15 15 0 0 1 4.17-2.65" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M10.66 5.11A15.36 15.36 0 0 1 12 5a15 15 0 0 1 10 3.82" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M5 13a10 10 0 0 1 5.24-2.76" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M14.47 10.48A10 10 0 0 1 19 13" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="m2 2 20 20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
    </svg>
  )
}

function SettingsIcon({ size = 16, strokeWidth = 2 }: SvgIconProps) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size} xmlns="http://www.w3.org/2000/svg">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.72l.15-.1a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
    </svg>
  )
}

function UserIcon({ size = 14, strokeWidth = 2 }: SvgIconProps) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size} xmlns="http://www.w3.org/2000/svg">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
    </svg>
  )
}

function HistoryIcon({ size = 16, strokeWidth = 2 }: SvgIconProps) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size} xmlns="http://www.w3.org/2000/svg">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M3 3v5h5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
      <path d="M12 7v5l4 2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
    </svg>
  )
}

export function EventCard({ event, isActionPending = false, onAction, onOpenTimeline }: EventCardProps) {
  const displayDate = event.lastActionDate ?? event.date
  const displayTime = event.lastActionTime ?? event.time
  const EventIcon =
    event.accent === 'red'
      ? AlertTriangleIcon
      : event.accent === 'yellow'
        ? WifiOffIcon
        : WifiIcon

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
              <span className="event-card__line-icon">
                <SettingsIcon size={16} strokeWidth={2} />
              </span>
              <span>{event.deviceLabel}</span>
              <a href="/devices">{event.deviceValue}</a>
            </p>
          ) : null}
          {event.parameterLine ? <p>{event.parameterLine}</p> : null}
          {event.description ? <p>{event.description}</p> : null}
          {event.userLine ? (
            <p className="event-card__line">
              <UserIcon size={14} strokeWidth={2} />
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
                <HistoryIcon size={16} strokeWidth={2} />
                История
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  )
}
