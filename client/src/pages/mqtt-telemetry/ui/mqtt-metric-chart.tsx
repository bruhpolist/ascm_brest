import { useRef, useState, type PointerEvent } from 'react'
import { Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip, type ChartOptions, type Plugin } from 'chart.js'
import { Line } from 'react-chartjs-2'
import type { DeviceState, TelemetryHistory } from '../api/mqtt'
import type { TimeRange } from '../model/chart-range'
import { displayReceivedTime } from '../model/message-view'
import { displayMetricNumber, displayMetricUnit } from '../model/metric-display'

ChartJS.register(LinearScale, LineElement, PointElement, Tooltip, Legend, Filler)
const colors = ['#1570ef', '#039855', '#dc6803', '#7f56d9', '#dd2590', '#0891b2']
const format = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 3 })
const crosshair: Plugin<'line'> = {
  id: 'mqtt-time-crosshair',
  afterDraw(chart) {
    const active = chart.getActiveElements()[0]
    if (!active) return
    const { ctx, chartArea } = chart
    ctx.save()
    ctx.beginPath()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = '#98a2b3'
    ctx.moveTo(active.element.x, chartArea.top)
    ctx.lineTo(active.element.x, chartArea.bottom)
    ctx.stroke()
    ctx.restore()
  },
}

export function MqttMetricChart({ metric, history, devices, onSelectRange }: {
  metric: { key: string; label: string; unit: string }; history: TelemetryHistory; devices: DeviceState[]; onSelectRange: (range: TimeRange) => void
}) {
  const chartRef = useRef<ChartJS<'line'>>(null)
  const dragRef = useRef<{ x: number; pointerId: number } | null>(null)
  const [selection, setSelection] = useState<{ left: number; width: number; top: number; height: number } | null>(null)
  const series = history.series.filter((item) => item.key === metric.key)
  const displayUnit = displayMetricUnit(metric.key, metric.unit)
  const configured = devices.filter((device) => series.some((item) => item.topic === device.topic))
    .flatMap((device) => device.fields.filter((field) => field.key === metric.key && field.limits).map((field) => ({ ...field.limits!, topic: device.topic })))
  const minima = configured.flatMap((rule) => rule.min === null ? [] : [rule.min])
  const maxima = configured.flatMap((rule) => rule.max === null ? [] : [rule.max])
  const yMin = minima.length ? Math.min(...minima) : undefined
  const yMax = maxima.length ? Math.max(...maxima) : undefined
  const displayYMin = yMin === undefined ? undefined : displayMetricNumber(metric.key, yMin)
  const displayYMax = yMax === undefined ? undefined : displayMetricNumber(metric.key, yMax)
  const validBounds = yMin === undefined || yMax === undefined || yMin < yMax
  const thresholdLines: Plugin<'line'> = { id: 'mqtt-critical-lines', afterDraw(chart) {
    const { ctx, chartArea, scales } = chart
    ctx.save(); ctx.strokeStyle = '#d92d20'; ctx.fillStyle = '#b42318'; ctx.setLineDash([5, 4])
    for (const value of new Set(configured.flatMap((rule) => rule.critical === null ? [] : [rule.critical]))) {
      const y = scales.y.getPixelForValue(displayMetricNumber(metric.key, value))
      if (y < chartArea.top || y > chartArea.bottom) continue
      ctx.beginPath(); ctx.moveTo(chartArea.left, y); ctx.lineTo(chartArea.right, y); ctx.stroke()
      ctx.fillText(`Критический: ${format(displayMetricNumber(metric.key, value))} ${displayUnit}`, chartArea.left + 4, Math.max(chartArea.top + 12, y - 5))
    }
    ctx.restore()
  } }
  const from = Date.parse(history.from), to = Date.parse(history.to)
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const timeLabel = (value: number) => new Date(value).toLocaleString('ru-RU', to - from <= 86400000
    ? { hour: '2-digit', minute: '2-digit', ...(history.bucketSeconds < 60 ? { second: '2-digit' } : {}) }
    : { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  const options: ChartOptions<'line'> = {
    responsive: true, maintainAspectRatio: false,
    animation: reducedMotion ? false : { duration: 400, easing: 'easeOutCubic' },
    interaction: { mode: 'nearest', axis: 'x', intersect: false },
    layout: { padding: { top: 10, right: 8 } },
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 8, usePointStyle: true, padding: 18, color: '#667085', font: { size: 11 } } },
      tooltip: {
        backgroundColor: '#101828', titleColor: '#fff', bodyColor: '#e4e7ec', padding: 12, cornerRadius: 9,
        callbacks: {
          title: (items) => items[0] ? displayReceivedTime(new Date(items[0].parsed.x ?? from).toISOString()) : '',
          label: (item) => {
            const point = series[item.datasetIndex]?.points[item.dataIndex]
            return point ? `${item.dataset.label}: ${format(displayMetricNumber(metric.key, point.average))} ${displayUnit}` : ''
          },
          afterLabel: (item) => {
            const point = series[item.datasetIndex]?.points[item.dataIndex]
            if (!point || format(point.min) === format(point.max)) return ''
            return `Мин. ${format(displayMetricNumber(metric.key, point.min))} · Макс. ${format(displayMetricNumber(metric.key, point.max))}`
          },
        },
      },
    },
    scales: {
      x: { type: 'linear', min: from, max: to, grid: { display: false }, border: { display: false },
        ticks: { maxTicksLimit: 6, maxRotation: 0, color: '#98a2b3', font: { size: 10 }, callback: (value) => timeLabel(Number(value)) } },
      y: { min: validBounds ? displayYMin : undefined, max: validBounds ? displayYMax : undefined,
        border: { display: false }, grid: { color: '#f2f4f7' }, ticks: { maxTicksLimit: 5, color: '#98a2b3', font: { size: 11 } },
        title: { display: !!displayUnit, text: displayUnit, color: '#98a2b3' } },
    },
  }
  function pointerPosition(event: PointerEvent<HTMLDivElement>) {
    const chart = chartRef.current
    if (!chart) return null
    const rect = chart.canvas.getBoundingClientRect()
    return { chart, x: event.clientX - rect.left, y: event.clientY - rect.top, rect }
  }
  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    const position = pointerPosition(event)
    if (!position) return
    const { x, y, chart } = position
    if (x < chart.chartArea.left || x > chart.chartArea.right || y < chart.chartArea.top || y > chart.chartArea.bottom) return
    dragRef.current = { x, pointerId: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current, position = pointerPosition(event)
    if (!drag || drag.pointerId !== event.pointerId || !position) return
    const { chart, rect } = position
    const x = Math.max(chart.chartArea.left, Math.min(chart.chartArea.right, position.x))
    const wrapper = event.currentTarget.getBoundingClientRect()
    setSelection({ left: Math.min(x, drag.x) + rect.left - wrapper.left, width: Math.abs(x - drag.x),
      top: chart.chartArea.top + rect.top - wrapper.top, height: chart.chartArea.height })
  }
  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current, position = pointerPosition(event)
    dragRef.current = null
    setSelection(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    if (!drag || drag.pointerId !== event.pointerId || !position || Math.abs(position.x - drag.x) < 8) return
    const x = Math.max(position.chart.chartArea.left, Math.min(position.chart.chartArea.right, position.x))
    const scale = position.chart.scales.x
    const selectedFrom = Math.max(from, Math.floor(Number(scale.getValueForPixel(Math.min(drag.x, x)))))
    const selectedTo = Math.min(to, Math.ceil(Number(scale.getValueForPixel(Math.max(drag.x, x)))))
    if (selectedTo - selectedFrom >= 1000) onSelectRange({ from: selectedFrom, to: selectedTo })
  }
  const summary = series.flatMap((item) => item.points)
  const outsideRange = summary.some((point) => (yMin !== undefined && point.min < yMin) || (yMax !== undefined && point.max > yMax))
  const last = summary.reduce<(typeof summary)[number] | undefined>((latest, point) => !latest || point.time > latest.time ? point : latest, undefined)
  return <article className="mqtt-panel mqtt-chart-panel">
    <div className="mqtt-panel-heading"><div><h3>{metric.label}</h3><p>{displayUnit || 'Значения декодера'}</p></div>
      {last && series.length === 1 && <div className="mqtt-chart-last"><strong>{format(displayMetricNumber(metric.key, last.average))}</strong><span>{displayUnit}</span><small>Последний интервал</small></div>}</div>
    {(minima.length > 0 || maxima.length > 0) && <p className="mqtt-footnote">Диапазон из конфигурации MQTT: {yMin === undefined ? 'авто' : format(displayMetricNumber(metric.key, yMin))} — {yMax === undefined ? 'авто' : format(displayMetricNumber(metric.key, yMax))} {displayUnit}.</p>}
    {!validBounds && <p className="mqtt-alert">Диапазоны устройств несовместимы. Проверьте конфигурации MQTT.</p>}
    {outsideRange && <p className="mqtt-alert">Есть показания за пределами настроенного диапазона графика. Их значения сохранены в истории.</p>}
    {series.some((item) => item.points.length) ? <div className="mqtt-chart mqtt-chart--interactive" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={() => { dragRef.current = null; setSelection(null) }}>
      <Line ref={chartRef} plugins={[crosshair, thresholdLines]} aria-label={`Изменения: ${metric.label}. Для выбора точного периода используйте поля начала и конца.`} role="img" options={options} data={{
        datasets: series.map((item) => {
          const device = devices.find((entry) => entry.topic === item.topic)
          const color = colors[Math.max(0, devices.findIndex((entry) => entry.topic === item.topic)) % colors.length]
          return { label: device ? `${device.name} · ${device.deviceId.slice(-6)}` : item.topic,
            data: item.points.map((point) => ({ x: Math.max(from, Date.parse(point.time)), y: displayMetricNumber(metric.key, point.average) })),
            borderColor: color, backgroundColor: (context) => {
              const area = context.chart.chartArea
              if (!area) return `${color}14`
              const gradient = context.chart.ctx.createLinearGradient(0, area.top, 0, area.bottom)
              gradient.addColorStop(0, `${color}26`); gradient.addColorStop(1, `${color}00`)
              return gradient
            }, fill: true, borderWidth: 2, pointRadius: summary.length > 50 ? 1 : 3, pointHoverRadius: 5,
            pointBackgroundColor: color, spanGaps: true, tension: 0,
          }
        }),
      }} />
      {selection && <div className="mqtt-chart-selection" style={selection} />}
    </div> : <div className="mqtt-empty"><p>За выбранный период показания не поступали.</p></div>}
  </article>
}
