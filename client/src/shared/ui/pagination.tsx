import { ChevronLeft, ChevronRight } from 'lucide-react'

type PaginationProps = {
  ariaLabel: string
  currentPage: number
  onPageChange: (page: number) => void
  pages: number
  totalCount: number
}

function getPaginationItems(currentPage: number, pages: number) {
  if (pages <= 6) {
    return Array.from({ length: pages }, (_, index) => index + 1)
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis' as const, pages]
  }

  if (currentPage >= pages - 3) {
    return [1, 'ellipsis' as const, pages - 4, pages - 3, pages - 2, pages - 1, pages]
  }

  return [1, 'ellipsis' as const, currentPage - 1, currentPage, currentPage + 1, 'ellipsis' as const, pages]
}

export function Pagination({ ariaLabel, currentPage, onPageChange, pages, totalCount }: PaginationProps) {
  if (totalCount <= 0 || pages <= 1) {
    return null
  }

  const items = getPaginationItems(currentPage, pages)

  return (
    <nav className="app-pagination" aria-label={ariaLabel}>
      <button
        aria-label="Предыдущая страница"
        className="app-pagination__arrow"
        disabled={currentPage === 1}
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        type="button"
      >
        <ChevronLeft aria-hidden="true" size={16} strokeWidth={2} />
      </button>

      <div className="app-pagination__pages">
        {items.map((item, index) => (
          item === 'ellipsis' ? (
            <span className="app-pagination__ellipsis" key={`ellipsis-${index}`}>...</span>
          ) : (
            <button
              aria-current={currentPage === item ? 'page' : undefined}
              className={currentPage === item ? 'app-pagination__page app-pagination__page--active' : 'app-pagination__page'}
              key={item}
              onClick={() => onPageChange(item)}
              type="button"
            >
              {item}
            </button>
          )
        ))}
      </div>

      <button
        aria-label="Следующая страница"
        className="app-pagination__arrow"
        disabled={currentPage === pages}
        onClick={() => onPageChange(Math.min(pages, currentPage + 1))}
        type="button"
      >
        <ChevronRight aria-hidden="true" size={16} strokeWidth={2} />
      </button>
    </nav>
  )
}
