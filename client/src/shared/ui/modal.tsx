import { type ReactNode, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useModalPresence } from '../lib/use-modal-presence'

type ModalProps = {
  children: ReactNode
  className?: string
  isOpen: boolean
  onClose: () => void
  title: string
}

export function Modal({ children, className = '', isOpen, onClose, title }: ModalProps) {
  const { isExiting, shouldRender } = useModalPresence(isOpen)

  useEffect(() => {
    if (!shouldRender) {
      return
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose, shouldRender])

  if (!shouldRender) {
    return null
  }

  return createPortal(
    <div className={isExiting ? 'modal-overlay modal-overlay--closing' : 'modal-overlay'} onMouseDown={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`modal-panel ${isExiting ? 'modal-panel--closing' : ''} ${className}`.trim()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="shared-modal__header">
          <h2>{title}</h2>
          <button aria-label="Закрыть" onClick={onClose} type="button">
            <X aria-hidden="true" size={22} strokeWidth={2} />
          </button>
        </header>

        {children}
      </section>
    </div>,
    document.body,
  )
}
