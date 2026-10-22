import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Maximize2, Pause, Play, RotateCw } from 'lucide-react'
import type { DeviceState } from '../api/mqtt'
import { displayReceivedTime } from '../model/message-view'
import { formatSchemeValue, readSchemeBindings, resolveSchemeSignal, schemeBindingsStorageKey, schemeSignals, type SchemeBindings, type SchemeSignal } from '../model/scheme-bindings'
import { HydraulicSchemeArtwork } from './scheme/hydraulic-scheme-artwork'
import { WaterFlow } from './scheme/water-flow'

export function MqttSchemesTab({ devices, loading }: { devices: DeviceState[]; loading: boolean }) {
  const [bindings, setBindings] = useState(readSchemeBindings)
  const [running, setRunning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [direction, setDirection] = useState(1)
  const [speed, setSpeed] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [fullscreen, setFullscreen] = useState(false)
  const [notice, setNotice] = useState('')
  const container = useRef<HTMLDivElement>(null)
  const maskId = `mqtt-water-${useId().replace(/:/g, '')}`
  const signals = schemeSignals.map((definition) => ({ ...definition, signal: resolveSchemeSignal(devices, definition.key, bindings[definition.key]) }))
  const pressure = signals.find((entry) => entry.key === 'pressure')?.signal
  const water = signals.find((entry) => entry.key === 'water')?.signal
  const unknownUnits = signals.filter(({ signal }) => signal && typeof signal.field.value === 'number' && !signal.field.unit)

  useEffect(() => {
    const onFullscreen = () => setFullscreen(document.fullscreenElement === container.current)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  function bind(key: SchemeSignal, topic: string) {
    const next: SchemeBindings = { ...bindings }
    next[key] = topic
    setBindings(next)
    try { localStorage.setItem(schemeBindingsStorageKey, JSON.stringify(next)) }
    catch { setNotice('Выбор источников действует до закрытия вкладки: браузер не разрешил сохранить настройки.') }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === container.current) await document.exitFullscreen()
      else await container.current?.requestFullscreen()
    } catch { setNotice('Полноэкранный режим недоступен в этом браузере.') }
  }

  return <div className="flex min-w-0 flex-col gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Гидравлический стенд</h2><p className="mt-1 text-sm text-slate-500">Показания MQTT на схеме установки · обновления в реальном времени</p></div>
      <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">Схема 01</span>
    </div>
    <div ref={container} className="min-w-0 overflow-auto rounded-xl border border-slate-200 bg-white [&:fullscreen]:rounded-none">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 p-4" role="group" aria-label="Отображение и анимация схемы">
        <button type="button" className="mqtt-button" aria-pressed={running} onClick={() => setRunning((value) => !value)}>{running ? <Pause size={16} /> : <Play size={16} />}{running ? 'Пауза' : 'Продолжить'}</button>
        <button type="button" className="mqtt-button" onClick={() => setDirection((value) => -value)}><RotateCw size={16} />Сменить направление</button>
        <span className="text-xs text-slate-500" aria-live="polite">{direction > 0 ? 'По часовой стрелке' : 'Против часовой стрелки'}</span>
        <label className="flex items-center gap-2 text-xs text-slate-600">Скорость<input className="w-20 accent-blue-600" type="range" min="0.4" max="2" step="0.1" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} /><output className="w-9 tabular-nums">{speed.toLocaleString('ru-RU')}×</output></label>
        <label className="flex items-center gap-2 text-xs text-slate-600">Масштаб<select className="rounded-md border border-slate-300 bg-white p-2" value={zoom} onChange={(event) => setZoom(Number(event.target.value))}><option value="1">По ширине</option><option value="1.5">150%</option><option value="2">200%</option></select></label>
        <button className="mqtt-button ml-auto" type="button" onClick={toggleFullscreen}><Maximize2 size={16} />{fullscreen ? 'Выйти из полного экрана' : 'На весь экран'}</button>
      </div>
      <p className="border-b border-amber-100 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">Стрелки показывают демонстрационное движение воды. Направление и скорость не определяются показаниями MQTT. Питание насоса по розетке не подтверждает фактическую циркуляцию воды.</p>
      {notice && <p role="status" className="px-4 pt-3 text-sm text-amber-800">{notice}</p>}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Мнемосхема стенда, для увеличенной схемы доступна горизонтальная прокрутка">
        <svg className="block h-auto max-w-none" style={{ width: `${zoom * 100}%`, minWidth: 860 }} viewBox="0 0 1920 1200" role="img" aria-label="Гидравлический стенд с показаниями MQTT. Источники и время обновления перечислены под схемой.">
          <HydraulicSchemeArtwork pressureCritical={pressure?.field.isCritical} waterCritical={water?.field.isCritical} pressure={formatSchemeValue(pressure)} pressureUnit={pressure ? pressure.field.unit || 'ед. не указана' : ''} water={formatSchemeValue(water)} waterUnit={water ? water.field.unit || 'ед. не указана' : ''}
            flow={<WaterFlow id={maskId} running={running} direction={direction} speed={speed} />} />
          <g fontFamily="Inter, sans-serif">
            <text x="1502" y="220" fill="#527087" fontSize="14" fontWeight="600" letterSpacing="1.3">ПОКАЗАНИЯ MQTT</text>
            <text x="1502" y="247" fill="#718797" fontSize="13">Единицы измерений — по данным приборов</text>
            {signals.map(({ key, label, signal }, index) => <g key={key} data-signal={key}>
              {signal?.field.isCritical && <rect x="1492" y={269 + index * 57} width="382" height="49" rx="7" fill="#fff1f0" />}
              <line x1="1502" y1={265 + index * 57} x2="1864" y2={265 + index * 57} stroke="#e3ebf1" />
              <text x="1502" y={298 + index * 57} fill="#526a7d" fontSize="16">{label}</text>
              <text x="1864" y={298 + index * 57} textAnchor="end" fill={signal ? '#253c51' : '#94a3b8'} fontSize="20" fontWeight="600">{formatSchemeValue(signal)}{signal?.field.unit ? ` ${signal.field.unit}` : signal && typeof signal.field.value === 'number' ? ' *' : ''}</text>
              {signal?.field.isCritical && <text x="1502" y={314 + index * 57} fill="#b42318" fontSize="11">Порог {signal.field.limits?.criticalDirection === 'below' ? '≤' : '≥'} {signal.field.limits?.critical} · текущее {formatSchemeValue(signal)}</text>}
            </g>)}
            {unknownUnits.length > 0 && <text x="1502" y="632" fill="#718797" fontSize="13">* Единица измерения не указана источником</text>}
          </g>
        </svg>
      </div>
    </div>
    {loading && <p role="status" className="text-sm text-slate-500">Загружаем показания приборов…</p>}
    {!loading && devices.length === 0 && <p role="status" className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">Показания пока не получены. Схема доступна для просмотра, значения появятся после получения данных MQTT.</p>}
    <section aria-label="Источники показаний схемы" className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {signals.map(({ key, label, signal }) => <article key={key} className={`min-w-0 rounded-xl border border-slate-200 p-4 ${signal?.field.isCritical ? 'bg-red-50' : 'bg-white'}`}>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-2 text-2xl font-semibold tabular-nums">{formatSchemeValue(signal)}{signal?.field.unit && <span className="ml-1 text-sm font-normal text-slate-500">{signal.field.unit}</span>}</p>
        {signal ? <>
          {signal.field.isCritical && <p className="mt-2 text-xs font-medium text-red-700">Критический порог {signal.field.limits?.criticalDirection === 'below' ? '≤' : '≥'} {signal.field.limits?.critical}{signal.field.unit && ` ${signal.field.unit}`} · текущее {formatSchemeValue(signal)}</p>}
          {!signal.field.unit && typeof signal.field.value === 'number' && <p className="mt-1 text-xs text-amber-700">Единица источника не подтверждена</p>}
          <Link className="mt-3 inline-flex max-w-full items-center gap-1 text-xs text-blue-700 hover:underline" to={`/mqtt-telemetry/devices/${encodeURIComponent(signal.device.topic)}`}><span className="truncate">{signal.device.name} · {signal.device.deviceId}</span><ArrowUpRight size={14} className="shrink-0" /></Link>
          <p className="mt-1 text-xs text-slate-500">Обновлено: <time dateTime={signal.field.updatedAt}>{displayReceivedTime(signal.field.updatedAt)}</time></p>
          {signal.device.retained && <p className="mt-1 text-xs text-amber-700">Сохранённое брокером значение</p>}
        </> : <p className="mt-3 text-xs text-slate-500">{bindings[key] === '' ? 'Источник отключён' : bindings[key] && bindings[key] !== 'auto' ? 'Выбранный источник недоступен' : 'Нет данных или требуется выбор источника'}</p>}
      </article>)}
    </section>
    <details className="rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-medium">Настроить источники показаний</summary>
      <p className="mt-3 text-xs leading-relaxed text-slate-500">Автовыбор использует единственный прибор с нужным показателем. По умолчанию выбраны подтверждённые приборы стенда. Настройки сохраняются в этом браузере.</p>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {schemeSignals.map(({ key, label }) => {
          const candidates = devices.filter((device) => device.fields.some((field) => field.key === key))
          const missing = bindings[key] && bindings[key] !== 'auto' && !candidates.some((device) => device.topic === bindings[key])
          return <label key={key} className="flex min-w-0 flex-col gap-2 text-xs text-slate-600">{label}
            <select className="w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm" value={bindings[key] ?? 'auto'} onChange={(event) => bind(key, event.target.value)}>
              <option value="auto">Автовыбор ({candidates.length} источников)</option><option value="">Не отображать</option>
              {missing && <option value={bindings[key]}>Недоступен: {bindings[key]}</option>}
              {candidates.map((device) => <option key={device.topic} value={device.topic}>{device.name} · {device.deviceId}</option>)}
            </select>
          </label>
        })}
      </div>
    </details>
  </div>
}
