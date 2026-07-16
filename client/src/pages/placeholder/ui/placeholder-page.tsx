type PlaceholderPageProps = {
  title: string
  description: string
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <section className="placeholder-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Раздел</p>
          <h1>{title}</h1>
        </div>
      </div>

      <div className="empty-state">
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
    </section>
  )
}
