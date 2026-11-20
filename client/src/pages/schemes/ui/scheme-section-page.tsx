import { useId, useState } from 'react'
import { ArrowLeft, Pencil, TriangleAlert } from 'lucide-react'
import { getSectionTitle, isSwitchClosed, type ConstructorSchemeDocument, type SchemeSection } from '../../../shared/ui/scheme-elements'
import { getControlName, getSectionControl, getSectionMessages, getSwitchBlockReason, type SchemeSwitchRequest } from '../../../shared/lib/scheme-controls'
import { SchemeCanvas } from './scheme-canvas'
import { getSectionBounds } from '../model/scheme-bounds'

export function SchemeSectionPage({ document, section, onBack, onUpdate, onRequestSwitch }: {
  document: ConstructorSchemeDocument
  section: SchemeSection
  onBack: () => void
  onUpdate: (document: ConstructorSchemeDocument) => void
  onRequestSwitch: (request: SchemeSwitchRequest) => void
}) {
  const elements = document.elements.filter((element) => section.elementIds.includes(element.id))
  const control = getSectionControl(document, section)
  const messages = getSectionMessages(document, section)
  const interlockId = useId()
  const enableBlock = getSwitchBlockReason(document, { sectionId: section.id, closed: true })
  const blockedActions = Object.fromEntries(control.directIds.flatMap(id => {
    const device = document.elements.find(element => element.id === id)
    const reason = device && !isSwitchClosed(device) ? getSwitchBlockReason(document, { sectionId: section.id, elementId: id, closed: true }) : null
    return reason ? [[id, reason]] : []
  }))
  const interlockReason = enableBlock ?? Object.values(blockedActions)[0]
  const [editing, setEditing] = useState(false)
  const title = getSectionTitle(document, section)
  const [name, setName] = useState(document.elements.find((element) => element.id === section.labelElementId)?.label ?? '')
  const bounds = getSectionBounds(document, section)
  const buses = document.elements.filter((element) => element.kind === 'voltage_bus' && element.y >= bounds.y - 60 && element.y <= bounds.y + bounds.height + 35 && Math.abs(element.x - (bounds.x + bounds.width / 2)) < (element.width ?? 0) / 2 + bounds.width / 2)
  const top = Math.min(bounds.y, ...buses.map((bus) => bus.y - 20))
  const diagram: ConstructorSchemeDocument = { ...document, name: title, canvas: { ...bounds, y: top, height: bounds.height + bounds.y - top },
    elements: [...buses.map((bus) => ({ ...bus, id: `${bus.id}-fragment`, label: '', width: bounds.width - 12, x: bounds.x + bounds.width / 2 })), ...elements], lines: document.lines.filter((line) => section.lineIds.includes(line.id)) }
  const controlled = control.main ? [control.main, ...control.linked] : []
  const allOn = controlled.length > 0 && controlled.every(isSwitchClosed)
  const allOff = controlled.length > 0 && controlled.every((element) => !isSwitchClosed(element))
  const main = control.main
  const reserve = document.elements.find((element) => element.id === section.reserveSwitchId)
  const source = document.elements.find((element) => element.id === section.sourceSwitchId)
  const mainLive = main && isSwitchClosed(main) && (!source || isSwitchClosed(source))
  const reserveLive = reserve && isSwitchClosed(reserve)
  return <section className="scheme-detail">
    <nav className="scheme-detail__toolbar" aria-label="Навигация по схеме">
      <button className="schemes-select-button" title={`Общая схема ТП №${document.substationNumber}`} onClick={onBack} type="button"><ArrowLeft size={16} />К схеме</button>
      <span>ТП №{document.substationNumber}</span>
      {section.labelElementId ? <button className="schemes-select-button scheme-detail__rename-toggle" onClick={() => setEditing(!editing)} type="button"><Pencil size={15} />Изменить название</button> : null}
    </nav>
    {editing ? <form className="scheme-detail__rename" onSubmit={(event) => { event.preventDefault(); if (!name.trim()) return; onUpdate({ ...document, elements: document.elements.map((element) => element.id === section.labelElementId ? { ...element, label: name.trim() } : element) }); setEditing(false) }}>
      <label>Название фидера<input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label><button className="schemes-select-button schemes-select-button--primary" type="submit">Сохранить название</button>
    </form> : null}
    <div className="scheme-detail__layout">
      <header className="scheme-detail__title"><p>Детальная схема · ТП №{document.substationNumber}</p><h1>{title}</h1></header>
      <div className="scheme-detail__drawing">
        <SchemeCanvas document={diagram} stateElements={document.elements} zoom={Math.min(1.5, 640 / diagram.canvas!.height, 700 / diagram.canvas!.width)} directControlIds={control.directIds} blockedActions={blockedActions} onDeviceAction={(elementId) => {
          const device = elements.find((element) => element.id === elementId)
          if (device) onRequestSwitch({ sectionId: section.id, elementId, closed: !isSwitchClosed(device) })
        }} />
        {control.directIds.length ? <p className="scheme-detail__direct-hint">Заземления и ПЗШ переключаются нажатием на символ с подтверждением.</p> : null}
      </div>
      <aside className="scheme-detail__controls">
        {main ? <div className="scheme-detail__actions">
          <strong>Управление участком · {getControlName(document, section, main)}</strong>
          <span className={`scheme-detail__position ${isSwitchClosed(main) ? 'scheme-detail__position--on' : 'scheme-detail__position--off'}`}>{isSwitchClosed(main) ? 'Включено' : 'Отключено'}</span>
          <div><button disabled={allOn || Boolean(enableBlock)} title={enableBlock ?? undefined} aria-describedby={enableBlock ? interlockId : undefined} onClick={() => onRequestSwitch({ sectionId: section.id, closed: true })} type="button">Включить</button><button disabled={allOff} onClick={() => onRequestSwitch({ sectionId: section.id, closed: false })} type="button">Отключить</button></div>
          {control.linked.length ? <p>Совместно переключаются {control.linked.map((element) => getControlName(document, section, element)).join(' и ')}.</p> : null}
        </div> : null}
        {interlockReason ? <p className="scheme-detail__interlock" id={interlockId} role="status"><TriangleAlert size={16} aria-hidden="true" />{interlockReason}</p> : null}
        <h2>Сигналы участка</h2>
        <div className="scheme-detail__messages" role="status" aria-live="polite">{messages.length ? messages.map((message) => <div key={message.id} className={`scheme-detail__message scheme-detail__message--${message.active === undefined ? 'unknown' : message.active ? 'on' : 'off'}`} data-message-id={message.id} aria-label={`${message.label}: ${message.active === undefined ? 'нет данных' : message.active ? 'включено' : 'отключено'}`} title={message.active === undefined ? 'Нет данных' : message.active ? 'Включено' : 'Отключено'}>
          <i aria-hidden="true" /><span>{message.label.replace(/^Положение /, '')}</span>
        </div>) : <p className="scheme-detail__hint">Сообщений для этого участка нет.</p>}</div>
        {section.kind === 'feeder' ? <div className="scheme-detail__supply"><strong>Питание фидера</strong><span>{mainLive && reserveLive ? 'Рабочая и запасная шины' : mainLive ? 'Рабочая шина' : reserveLive ? 'Запасная шина' : 'Нет питания'}</span>{mainLive && reserveLive ? <p><TriangleAlert size={16} />Оба пути питания замкнуты.</p> : null}</div> : null}
        <dl className="scheme-detail__telemetry"><div><dt>Ток, А</dt><dd>—</dd></div><div><dt>Напряжение, В</dt><dd>—</dd></div></dl><p className="scheme-detail__hint">Телеметрия для участка не подключена. Состояния схемы сохраняются в этом браузере.</p>
      </aside>
    </div>
  </section>
}
