type SummaryItem = {
  label: string
  value: string
  meta?: string
  tone?: 'danger' | 'warning'
}

type EventsSummary = {
  alarms: number
  critical: number
  high: number
  total: number
  warnings: number
}

const emptySummary: EventsSummary = {
  alarms: 0,
  critical: 0,
  high: 0,
  total: 0,
  warnings: 0,
}

function getSummaryItems(summary: EventsSummary): SummaryItem[] {
  return [
    { label: 'Всего событий', value: String(summary.total) },
    { label: 'Аварии', value: String(summary.alarms), meta: `Критичных: ${summary.critical}`, tone: 'danger' },
    { label: 'Высокий приоритет', value: String(summary.high), tone: 'danger' },
    { label: 'Предупреждения', value: String(summary.warnings), tone: 'warning' },
  ]
}

export function EventsSummaryGrid({ summary = emptySummary }: { summary?: EventsSummary }) {
  const summaryItems = getSummaryItems(summary)

  return (
    <div className="events-summary-grid">
      {summaryItems.map((item) => (
        <article className="events-summary-card" key={item.label}>
          <span>{item.label}</span>
          <strong className={item.tone ? `is-${item.tone}` : ''}>{item.value}</strong>
          {item.meta ? <em>{item.meta}</em> : null}
        </article>
      ))}
    </div>
  )
}
