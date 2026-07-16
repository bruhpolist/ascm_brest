import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <main className="not-found-page">
      <section className="empty-state empty-state--center">
        <span className="not-found-page__code">404</span>
        <strong>Страница не найдена</strong>
        <p>Такого раздела нет или ссылка устарела.</p>
        <Link className="button button--primary" to="/">
          На главную
        </Link>
      </section>
    </main>
  )
}
