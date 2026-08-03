import { useCallback, useEffect, useState } from 'react'
import { apiFetch, connectRealtime } from '../../../shared/api/http'
import { Pagination } from '../../../shared/ui/pagination'
import type { SystemEvent } from '../model/events'
import { AlarmTimelineModal } from './alarm-timeline-modal'
import { EventCard } from './event-card'
import { EventsFilters } from './events-filters'
import { EventsSummaryGrid } from './events-summary-grid'

type SystemEventsResponse = {
  count: number
  items: SystemEvent[]
  pages: number
  summary: {
    alarms: number
    critical: number
    high: number
    total: number
    warnings: number
  }
}
const systemEventsPageLimit = 10

export function SystemEventsSection() {
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState('today')
  const [type, setType] = useState('Все')
  const [device, setDevice] = useState('all')
  const [userFilter, setUserFilter] = useState('all')
  const [events, setEvents] = useState<SystemEvent[]>([])
  const [summary, setSummary] = useState<SystemEventsResponse['summary']>()
  const [error, setError] = useState('')
  const [isLoading, setLoading] = useState(true)
  const [timelineEvent, setTimelineEvent] = useState<SystemEvent | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pagination, setPagination] = useState({ count: 0, pages: 1 })

  const loadEvents = useCallback(() => {
    const params = new URLSearchParams({
      limit: String(systemEventsPageLimit),
      page: String(currentPage),
    })

    if (type !== 'Все') {
      params.set('type', type)
    }

    if (query.trim()) {
      params.set('query', query.trim())
    }

    if (period !== 'all') {
      params.set('period', period)
    }

    if (device !== 'all') {
      params.set('device', device)
    }

    if (userFilter !== 'all') {
      params.set('user', userFilter)
    }

    setLoading(true)
    setError('')

    return apiFetch<SystemEventsResponse>(`/system-events?${params.toString()}`)
      .then((response) => {
        setEvents(response.items)
        setPagination({ count: response.count, pages: response.pages })
        setSummary(response.summary)
        if (currentPage > response.pages) {
          setCurrentPage(response.pages)
        }
      })
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить события')
      })
      .finally(() => setLoading(false))
  }, [currentPage, device, period, query, type, userFilter])

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      loadEvents()
    }, 250)

    return () => window.clearTimeout(timerId)
  }, [loadEvents])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'system-events:changed') {
      loadEvents()
    }
  }), [loadEvents])

  return (
    <section className="system-events">
      <header className="system-events__header">
        <h2>Журнал событий системы</h2>
        <p>Система мониторинга энергетического оборудования</p>
      </header>

      <EventsSummaryGrid summary={summary} />
      <EventsFilters
        device={device}
        period={period}
        query={query}
        setDevice={(value) => {
          setDevice(value)
          setCurrentPage(1)
        }}
        setPeriod={(value) => {
          setPeriod(value)
          setCurrentPage(1)
        }}
        setQuery={(value) => {
          setQuery(value)
          setCurrentPage(1)
        }}
        setType={(value) => {
          setType(value)
          setCurrentPage(1)
        }}
        setUser={(value) => {
          setUserFilter(value)
          setCurrentPage(1)
        }}
        type={type}
        user={userFilter}
      />

      {error ? <div className="alarms-page__error">{error}</div> : null}
      {isLoading ? <div className="alarms-page__state">Загрузка событий...</div> : null}

      <div className="system-events__list">
        {events.map((event) => (
          <EventCard event={event} key={event.id} onOpenTimeline={setTimelineEvent} />
        ))}
      </div>

      {!isLoading && events.length === 0 ? (
        <div className="alarms-page__state">Событий пока нет</div>
      ) : null}

      <Pagination
        ariaLabel="Пагинация журнала событий"
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        pages={pagination.pages}
        totalCount={pagination.count}
      />

      {timelineEvent ? (
        <AlarmTimelineModal event={timelineEvent} onClose={() => setTimelineEvent(null)} />
      ) : null}
    </section>
  )
}
