import { ArrowRight, Power } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Modal } from '../../../shared/ui/modal'
import { getSectionTitle, isSwitchClosed, type ConstructorSchemeDocument } from '../../../shared/ui/scheme-elements'
import { getSwitchPlan, type SchemeSwitchRequest } from '../../../shared/lib/scheme-controls'

export function SchemeSwitchDialog({ document, request, onCancel, onConfirm }: {
  document: ConstructorSchemeDocument
  request: SchemeSwitchRequest
  onCancel: () => void
  onConfirm: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const descriptionId = useId()
  const plan = getSwitchPlan(document, request)
  useEffect(() => {
    const previous = window.document.activeElement as HTMLElement | null
    cancelRef.current?.focus()
    return () => {
      if (!previous?.isConnected) return
      const target = previous.matches(':disabled') ? previous.parentElement?.querySelector<HTMLElement>('button:not(:disabled)') : previous
      target?.focus()
    }
  }, [])
  if (!plan) return null
  const verb = request.closed ? 'Включить' : 'Отключить'
  return <Modal isOpen title={request.closed ? 'Включить оборудование?' : 'Отключить оборудование?'} onClose={onCancel} className="scheme-switch-dialog">
    <div ref={bodyRef} className="scheme-switch-dialog__body" role="alertdialog" aria-modal="true" aria-label="Подтверждение переключения" aria-describedby={descriptionId} onKeyDown={(event) => {
      if (event.key !== 'Tab') return
      const buttons = Array.from(bodyRef.current?.closest('.modal-panel')?.querySelectorAll<HTMLButtonElement>('button') ?? [])
      if (event.shiftKey && window.document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1)?.focus() }
      else if (!event.shiftKey && window.document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0]?.focus() }
    }}>
      <p className="scheme-switch-dialog__scope">ТП №{document.substationNumber}<span aria-hidden="true"> / </span>{getSectionTitle(document, plan.section)}</p>
      <div className="scheme-switch-dialog__target" id={descriptionId}>
        <div className={`scheme-switch-dialog__symbol ${request.closed ? 'is-on' : 'is-off'}`}><Power size={24} strokeWidth={1.8} aria-hidden="true" /></div>
        <div><span>{request.elementId ? 'Отдельный элемент' : 'Управление участком'}</span><h3>{plan.names[0]}</h3></div>
      </div>
      <div className="scheme-switch-dialog__transition" aria-label="Изменение положения"><span>{isSwitchClosed(plan.primary) ? 'Включено' : 'Отключено'}</span><ArrowRight size={18} aria-hidden="true" /><strong className={request.closed ? 'is-on' : 'is-off'}>{request.closed ? 'Включено' : 'Отключено'}</strong></div>
      {plan.names.length > 1 ? <div className="scheme-switch-dialog__linked"><p>Переключатся вместе с ним</p><div>{plan.names.slice(1).map(name => <span key={name}>{name}</span>)}</div></div> : null}
      <div className="scheme-switch-dialog__actions"><button ref={cancelRef} onClick={onCancel} type="button">Отмена</button><button onClick={onConfirm} type="button"><Power size={16} aria-hidden="true" />{verb}</button></div>
    </div>
  </Modal>
}
