type SummaryItem = {
  label: string
  value: string
  meta?: string
  tone?: 'danger' | 'warning'
}

const summaryItems: SummaryItem[] = [
  { label: 'Всего событий', value: '10' },
  { label: 'Аварии', value: '12', meta: 'Активных: 2', tone: 'danger' },
  { label: 'Ошибки', value: '3', tone: 'danger' },
  { label: 'Предупреждения', value: '2', tone: 'warning' },
]

export function EventsSummaryGrid() {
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
