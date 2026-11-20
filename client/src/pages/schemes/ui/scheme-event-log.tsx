import { useEffect, useRef, useState } from 'react'
import { Clock3, Search, UserRound, Workflow } from 'lucide-react'
import { Modal } from '../../../shared/ui/modal'
import { CustomSelect } from '../../../shared/ui/custom-select'

export type SchemeEvent = { time: string; date: string; node: string; message: string; operator: string; auto: string }
export function SchemeEventLog({ station, rows, onClose }: { station: number; rows: SchemeEvent[]; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [source, setSource] = useState('all')
  const searchRef = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    searchRef.current?.focus()
    return () => { if (previous?.isConnected) previous.focus() }
  }, [])
  const filtered = rows.filter(row => `${row.node} ${row.message} ${row.date} ${row.time}`.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))
    && (source === 'all' || source === 'operator' && row.operator === '+' || source === 'auto' && row.auto === '+' || source === 'system' && row.operator !== '+' && row.auto !== '+'))
  return <Modal isOpen title="Журнал событий" className="scheme-event-dialog" onClose={onClose}>
    <div className="scheme-event-dialog__body" ref={bodyRef} role="dialog" aria-modal="true" aria-label="Журнал событий схемы" onKeyDown={event => {
      if (event.key !== 'Tab') return
      const controls = Array.from(bodyRef.current?.closest('.modal-panel')?.querySelectorAll<HTMLElement>('button:not(:disabled), input, [tabindex="0"]') ?? [])
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus() }
      else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0]?.focus() }
    }}>
      <div className="scheme-event-dialog__scope"><span>ТП №{station}</span><p>Переключения оборудования и системные сообщения</p></div>
      <div className="scheme-event-dialog__filters"><label className="scheme-event-search"><Search size={17} aria-hidden="true" /><input ref={searchRef} aria-label="Поиск по событиям" placeholder="Устройство или текст сообщения" value={query} onChange={event => setQuery(event.target.value)} /></label><CustomSelect hideLabel label="Источник события" ariaLabel="Источник события" value={source} onChange={setSource} options={[{ label: 'Все источники', value: 'all' }, { label: 'Оператор', value: 'operator' }, { label: 'Автоматика', value: 'auto' }, { label: 'Система', value: 'system' }]} /></div>
      <div className="scheme-event-dialog__count" role="status">Показано {filtered.length} из {rows.length} событий</div>
      <div className="scheme-event-scroll" tabIndex={0} aria-label="События выбранной подстанции">
        <table className="scheme-event-table"><thead><tr><th scope="col">Время</th><th scope="col">Узел</th><th scope="col">Событие</th><th scope="col">Источник</th></tr></thead><tbody>{filtered.map((row, index) => {
          const actor = row.operator === '+' ? row.auto === '+' ? 'Оператор и АСУ' : 'Оператор' : row.auto === '+' ? 'Автоматика' : 'Система'
          const Icon = row.operator === '+' ? UserRound : Workflow
          const tone = row.message.startsWith('Включено:') ? 'on' : row.message.startsWith('Отключено:') ? 'off' : 'neutral'
          return <tr key={`${row.date}-${row.time}-${index}`}><td className="scheme-event-time"><time>{row.time}</time><span>{row.date}</span></td><td className="scheme-event-node">{row.node}</td><td className="scheme-event-message"><span className={`scheme-event-dot scheme-event-dot--${tone}`} aria-hidden="true" />{row.message}</td><td className="scheme-event-actor"><span><Icon size={14} aria-hidden="true" />{actor}</span></td></tr>
        })}</tbody></table>
        {!filtered.length ? <div className="scheme-event-empty"><Clock3 size={28} aria-hidden="true" /><strong>События не найдены</strong><p>Измените текст поиска или источник событий.</p><button type="button" onClick={() => { setQuery(''); setSource('all') }}>Сбросить фильтры</button></div> : null}
      </div>
      <footer className="scheme-event-dialog__footer">Время указано по Минску · новые события сверху</footer>
    </div>
  </Modal>
}
