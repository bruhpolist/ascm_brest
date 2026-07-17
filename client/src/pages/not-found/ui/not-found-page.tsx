import { Link } from 'react-router-dom'

type NotFoundPageProps = {
  description?: string
  title?: string
}

export function NotFoundPage({
  description = 'Данный ресурс отсутствует',
  title = 'Страница не найдена',
}: NotFoundPageProps) {
  return (
    <main className="not-found-page">
      <section className="empty-state empty-state--center">
        <span className="not-found-page__code">404</span>
        <strong>{title}</strong>
        <p>{description}</p>
        <Link className="button button--primary" to="/">
          На главную
        </Link>
      </section>
    </main>
  )
}
