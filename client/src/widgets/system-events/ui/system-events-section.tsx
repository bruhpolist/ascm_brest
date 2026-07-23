import { useState } from 'react'
import { systemEvents, type SystemEvent } from '../model/events'
import { AlarmTimelineModal } from './alarm-timeline-modal'
import { EventCard } from './event-card'
import { EventsFilters } from './events-filters'
import { EventsSummaryGrid } from './events-summary-grid'

export function SystemEventsSection() {
  const [query, setQuery] = useState('')
  const [type, setType] = useState('Все')
  const [timelineEvent, setTimelineEvent] = useState<SystemEvent | null>(null)

  const normalizedQuery = query.trim().toLowerCase()
  const filteredEvents = systemEvents.filter((event) => {
    const matchesType = type === 'Все' || event.severity === type
    const matchesQuery =
      normalizedQuery.length === 0 ||
      `${event.title} ${event.description} ${event.deviceValue ?? ''}`
        .toLowerCase()
        .includes(normalizedQuery)

    return matchesType && matchesQuery
  })

  return (
    <section className="system-events">
      <header className="system-events__header">
        <h2>Журнал событий системы</h2>
        <p>Система мониторинга энергетического оборудования</p>
      </header>

      <EventsSummaryGrid />
      <EventsFilters query={query} setQuery={setQuery} type={type} setType={setType} />

      <div className="system-events__list">
        {filteredEvents.map((event) => (
          <EventCard event={event} key={event.id} onOpenTimeline={setTimelineEvent} />
        ))}
      </div>

      {timelineEvent ? (
        <AlarmTimelineModal event={timelineEvent} onClose={() => setTimelineEvent(null)} />
      ) : null}
    </section>
  )
}
