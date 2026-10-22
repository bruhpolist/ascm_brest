import { CustomSelect } from '../../../shared/ui/custom-select'
import { Fragment, useState } from 'react'
import { ChevronDown, ChevronUp, Search } from 'lucide-react'
import type { DeviceState, MqttInbox, MqttMessage } from '../api/mqtt'
import { asObject, displayReceivedTime, messageView, payloadFields } from '../model/message-view'
import { useMqttResource } from '../model/use-mqtt-resource'

function MessageDetails({ message }: { message: MqttMessage }) {
  const previous = asObject(message.previousPayload)
  const current = asObject(message.parsedPayload)
  const changes = Object.entries(current).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(previous[key]))
  const display = (value: unknown) => value == null ? 'Не передавалось' : typeof value === 'object' ? JSON.stringify(value) : String(value)
  return <div className="mqtt-details">
    <h3>{message.previousPayload == null ? 'Первое сохранённое сообщение устройства' : 'Изменения относительно предыдущего сообщения этого топика'}</h3>
    {changes.length ? <dl className="mqtt-fields">{changes.map(([key, value]) => <div key={key}><dt>{payloadFields({ [key]: value })[0]?.label ?? key}</dt><dd><span className="mqtt-muted">{display(previous[key])}</span> → <strong>{display(value)}</strong></dd></div>)}</dl>
      : <p>{message.parsedPayload !== null && typeof message.parsedPayload !== 'object' ? `Значение: ${display(message.previousPayload)} → ${display(message.parsedPayload)}` : message.parsedPayload === null ? 'Изменения отдельных полей недоступны для этого формата.' : 'Значения совпадают с предыдущим сообщением.'}</p>}
    <h3 className="mqtt-details-subtitle">Все полученные поля</h3>
    {message.parsedPayload !== null ? <dl className="mqtt-fields">{payloadFields(message.parsedPayload).map((field, index) => <div key={`${field.label}-${index}`}><dt>{field.label}</dt><dd>{field.value || '—'}</dd></div>)}</dl>
      : <p>Получены {message.encoding === 'base64' ? 'бинарные' : 'текстовые'} данные.</p>}
    {message.telemetryPayload != null && <details className="mqtt-raw"><summary>Показатели, извлечённые для карточки и графиков</summary><dl className="mqtt-fields">{payloadFields(message.telemetryPayload).map((field, index) => <div key={`${field.label}-${index}`}><dt>{field.label}</dt><dd>{field.value || '—'}</dd></div>)}</dl></details>}
    <p className="mqtt-muted">QoS {message.qos} · Кодировка: {message.encoding} · ID записи: {message.id}</p>
    <details className="mqtt-raw"><summary>Исходное сообщение</summary><pre>{message.rawPayload}</pre></details>
  </div>
}

export function MqttMessagesTab({ devices, refreshVersion }: { devices: DeviceState[]; refreshVersion: number }) {
  const [search, setSearch] = useState('')
  const [topic, setTopic] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [cursors, setCursors] = useState<Array<string | undefined>>([undefined])
  const [expanded, setExpanded] = useState<string | null>(null)
  const cursor = cursors.at(-1)
  const params = new URLSearchParams({ limit: '50' })
  if (search.trim()) params.set('search', search.trim())
  if (topic) params.set('topic', topic)
  if (cursor) params.set('before', cursor)
  if (from) params.set('from', new Date(`${from}T00:00:00`).toISOString())
  if (to) params.set('to', new Date(`${to}T23:59:59.999`).toISOString())
  const { data, error, updatedAt } = useMqttResource<MqttInbox>(`/mqtt/messages?${params}`, refreshVersion, !cursor && !to)
  const messages = data?.messages ?? []
  const resetPage = () => { setCursors([undefined]); setExpanded(null) }
  return <section className="mqtt-panel" aria-label="История сообщений">
    <div className="mqtt-panel-heading"><div><h2>История сообщений</h2><p>Все сохранённые сообщения lora. Повторные публикации также сохраняются.</p></div><span className="mqtt-count">Страница {cursors.length}</span></div>
    <div className="mqtt-filters mqtt-message-filters">
      <label className="mqtt-search"><Search size={18} aria-hidden="true" /><input aria-label="Поиск по топику и содержимому" placeholder="Поиск по топику и содержимому" maxLength={200} value={search} onChange={(event) => { setSearch(event.target.value); resetPage() }} /></label>
      <CustomSelect label="Устройство / топик" value={topic} onChange={value => { setTopic(value); resetPage() }} options={[{ value: '', label: 'Все топики' }, ...devices.map(device => ({ value: device.topic, label: `${device.name} · ${device.deviceId}` }))]} />
      <label>Получено с<input type="date" value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); resetPage() }} /></label>
      <label>Получено по<input type="date" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); resetPage() }} /></label>
    </div>
    {error && <p className="mqtt-alert" role="alert">{error}{data ? ' Показаны ранее загруженные сообщения.' : ''}</p>}
    <div className="mqtt-table-scroll"><table className="mqtt-table">
      <thead><tr><th>Устройство / топик</th><th>Получено сервером</th><th>Тип сообщения</th><th>Изменения и подробности</th></tr></thead>
      <tbody>{messages.map((message) => {
        const view = messageView(message)
        const device = devices.find((item) => item.topic === (message.deviceTopic ?? message.topic))
        const name = view.name === 'Источник без имени' ? device?.name ?? view.name : view.name
        const open = expanded === message.id
        return <Fragment key={message.id}><tr>
          <td><strong>{name}</strong><small>{view.deviceId || device?.deviceId}</small><code>{message.topic}</code></td>
          <td>{displayReceivedTime(message.receivedAt)}{view.senderTime && <small>Время отправителя: {view.senderTime}</small>}</td>
          <td><span className={`mqtt-badge ${message.retained ? 'mqtt-badge--retained' : ''}`}>{message.retained ? 'Сохранённое брокером' : 'Входящее'}</span></td>
          <td><button className="mqtt-details-button" type="button" aria-expanded={open} aria-controls={`mqtt-detail-${message.id}`} onClick={() => setExpanded(open ? null : message.id)}>{open ? <ChevronUp size={18} /> : <ChevronDown size={18} />} {open ? 'Скрыть' : 'Посмотреть'}</button></td>
        </tr>{open && <tr id={`mqtt-detail-${message.id}`}><td colSpan={4}><MessageDetails message={message} /></td></tr>}</Fragment>
      })}</tbody>
    </table></div>
    {!messages.length && <div className="mqtt-empty"><h3>{error ? 'Данные недоступны' : !data ? 'Загружаем историю…' : 'Сообщения не найдены'}</h3><p>{data ? 'Измените фильтры или дождитесь поступления новых сообщений.' : 'История загружается из базы данных.'}</p></div>}
    <footer className="mqtt-table-footer"><span>{messages.length} сообщений · Проверено: {displayReceivedTime(updatedAt)}{cursor ? ' · Архивная страница' : ''}</span><div>
      <button className="mqtt-button" type="button" disabled={cursors.length === 1} onClick={() => { setCursors((previous) => previous.slice(0, -1)); setExpanded(null) }}>Новее</button>
      <button className="mqtt-button" type="button" disabled={!data?.hasMore || !data.nextCursor} onClick={() => { if (data?.nextCursor) setCursors((previous) => [...previous, data.nextCursor!]); setExpanded(null) }}>Ранее</button>
    </div></footer>
    <p className="mqtt-history-note mqtt-footnote">История хранится полностью с начала сбора данных. Показаны страницы по 50 сообщений; поиск и даты применяются ко всей базе. В подробностях доступны изменения полей и исходный JSON. Пропущенные в публикации поля не считаются удалёнными. На архивных страницах автоматическое обновление приостановлено.</p>
  </section>
}
