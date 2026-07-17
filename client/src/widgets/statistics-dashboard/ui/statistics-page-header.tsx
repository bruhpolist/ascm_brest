import { Download, RotateCw } from 'lucide-react'

export function StatisticsPageHeader() {
  return (
    <header className="statistics-page-header">
      <div>
        <h1>Обзор системы</h1>
        <p>Четверг, 26 февраля 2026 • 14:32</p>
      </div>

      <div className="statistics-page-header__actions">
        <button className="statistics-button statistics-button--secondary" type="button">
          <Download aria-hidden="true" size={16} strokeWidth={2} />
          <span>Экспорт данных</span>
        </button>
        <button className="statistics-button statistics-button--primary" type="button">
          <RotateCw aria-hidden="true" size={16} strokeWidth={2} />
          <span>Обновить данные</span>
        </button>
      </div>
    </header>
  )
}
