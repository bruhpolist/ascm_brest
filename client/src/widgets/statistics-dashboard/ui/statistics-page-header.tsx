import { Download, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'

type StatisticsPageHeaderProps = {
  actions?: ReactNode
  subtitle?: string
  title?: string
}

function formatCurrentDate() {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    month: 'long',
    weekday: 'long',
    year: 'numeric',
  }).format(new Date())
}

export function StatisticsPageHeader({
  actions,
  subtitle = formatCurrentDate(),
  title = 'Обзор системы',
}: StatisticsPageHeaderProps) {
  return (
    <header className="statistics-page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      <div className="statistics-page-header__actions">
        {actions ?? (
          <>
            <button className="statistics-button statistics-button--secondary" type="button">
              <Download aria-hidden="true" size={16} strokeWidth={2} />
              <span>Экспорт данных</span>
            </button>
            <button className="statistics-button statistics-button--primary" type="button">
              <RotateCw aria-hidden="true" size={16} strokeWidth={2} />
              <span>Обновить данные</span>
            </button>
          </>
        )}
      </div>
    </header>
  )
}
