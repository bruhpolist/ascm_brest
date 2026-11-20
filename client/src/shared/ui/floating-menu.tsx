import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  open: boolean
  anchorRef: RefObject<HTMLElement | null>
  onClose: () => void
  children: ReactNode
  className?: string
  width?: number
  align?: 'start' | 'end'
  role?: 'listbox' | 'menu'
  label?: string
}

// Menus live outside scrolling tables and modal panels.
export function FloatingMenu({ open, anchorRef, onClose, children, className = '', width, align = 'start', role, label }: Props) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [geometry, setGeometry] = useState({ left: 0, top: 0, width: 0, maxHeight: 0 })
  useLayoutEffect(() => {
    if (!open) return
    const update = () => {
      const anchor = anchorRef.current, menu = menuRef.current
      if (!anchor || !menu) return
      const rect = anchor.getBoundingClientRect()
      const viewport = window.visualViewport
      const edgeX = viewport?.offsetLeft ?? 0, edgeY = viewport?.offsetTop ?? 0
      const viewportWidth = viewport?.width ?? window.innerWidth, viewportHeight = viewport?.height ?? window.innerHeight
      const menuWidth = Math.min(width ?? rect.width, viewportWidth - 16)
      const below = edgeY + viewportHeight - rect.bottom - 14
      const above = rect.top - edgeY - 14
      const up = below < Math.min(menu.scrollHeight, 240) && above > below
      const maxHeight = Math.max(0, Math.min(360, up ? above : below))
      const height = Math.min(menu.scrollHeight, maxHeight)
      const next = {
        left: Math.max(edgeX + 8, Math.min(align === 'end' ? rect.right - menuWidth : rect.left, edgeX + viewportWidth - menuWidth - 8)),
        top: Math.max(edgeY + 8, up ? rect.top - height - 6 : rect.bottom + 6), width: menuWidth, maxHeight,
      }
      setGeometry((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next)
    }
    const pointer = (event: PointerEvent) => {
      if (!anchorRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node)) onClose()
    }
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); anchorRef.current?.querySelector('button')?.focus() }
    }
    update()
    const observer = new ResizeObserver(update)
    if (anchorRef.current) observer.observe(anchorRef.current)
    if (menuRef.current) observer.observe(menuRef.current)
    document.addEventListener('pointerdown', pointer)
    document.addEventListener('keydown', key, true)
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('pointerdown', pointer)
      document.removeEventListener('keydown', key, true)
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('resize', update)
    }
  }, [open, anchorRef, onClose, width, align])
  if (!open) return null
  return createPortal(<div ref={menuRef} className={`floating-menu ${className}`} role={role} aria-label={label}
    style={{ position: 'fixed', ...geometry, right: 'auto', bottom: 'auto', minWidth: 0, zIndex: 11000, overflowY: 'auto', visibility: geometry.width ? 'visible' : 'hidden' }}
    onKeyDown={(event) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || event.target instanceof HTMLInputElement) return
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
      const current = items.indexOf(document.activeElement as HTMLButtonElement)
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      event.preventDefault(); items[index]?.focus()
    }}>{children}</div>, document.body)
}
