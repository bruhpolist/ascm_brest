import { useEffect, useRef, useState } from 'react'
import { FileUp, History, LayoutTemplate, Save, Wrench } from 'lucide-react'
import { FloatingMenu } from '../../../shared/ui/floating-menu'

export function SchemeTools({ onConstructor, onImport, onTemplate, onUndo }: {
  onConstructor: () => void
  onImport: () => void
  onTemplate?: () => void
  onUndo?: () => void
}) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => window.document.querySelector<HTMLButtonElement>('.scheme-tools-menu button')?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])
  const close = () => { setOpen(false); anchor.current?.querySelector('button')?.focus() }
  const run = (action: () => void) => { close(); action() }
  return <div className="scheme-tools" ref={anchor}>
    <button className="schemes-select-button scheme-tools__trigger" type="button" aria-label="Инструменты схемы" title="Инструменты схемы" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)}><Wrench size={18} aria-hidden="true" /></button>
    <FloatingMenu open={open} anchorRef={anchor} onClose={close} width={284} align="end" role="menu" label="Инструменты схемы" className="scheme-tools-menu">
      <span className="scheme-tools-menu__label">Загрузить схему</span>
      <button role="menuitem" type="button" onClick={() => run(onConstructor)}><Save size={17} aria-hidden="true" /><span>Из конструктора<small>Сохранённая схема этой ТП</small></span></button>
      <button role="menuitem" type="button" onClick={() => run(onImport)}><FileUp size={17} aria-hidden="true" /><span>Импорт JSON<small>Выбрать файл со схемой</small></span></button>
      {onTemplate ? <button role="menuitem" type="button" onClick={() => run(onTemplate)}><LayoutTemplate size={17} aria-hidden="true" /><span>Схема из макета<small>Вернуть исходное расположение</small></span></button> : null}
      {onUndo ? <button role="menuitem" type="button" onClick={() => run(onUndo)}><History size={17} aria-hidden="true" /><span>Отменить замену</span></button> : null}
    </FloatingMenu>
  </div>
}
