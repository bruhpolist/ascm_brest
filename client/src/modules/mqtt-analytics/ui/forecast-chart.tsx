// Адаптация графика прогноза Analytics: только фактический MQTT-ряд и его модель.
import { Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip, type ChartOptions, type Plugin } from 'chart.js'
import { Line } from 'react-chartjs-2'
import type { MqttMetricAnalysis } from '../model/types'

ChartJS.register(LinearScale, LineElement, PointElement, Tooltip, Legend, Filler)
const format = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 3 })
export function ForecastChart({ metric }: { metric: MqttMetricAnalysis }) {
  const threshold: Plugin<'line'> = { id: 'mqtt-analysis-threshold', afterDraw(chart) {
    if (metric.limits.critical === null) return
    const y = chart.scales.y.getPixelForValue(metric.limits.critical)
    if (y < chart.chartArea.top || y > chart.chartArea.bottom) return
    const { ctx, chartArea } = chart
    ctx.save(); ctx.strokeStyle = '#d92d20'; ctx.setLineDash([5, 4]); ctx.beginPath()
    ctx.moveTo(chartArea.left, y); ctx.lineTo(chartArea.right, y); ctx.stroke(); ctx.restore()
  } }
  const forecast = metric.forecast.points
  const gaps = metric.points.slice(1).map((p, i) => Date.parse(p.time) - Date.parse(metric.points[i].time)).sort((a, b) => a - b)
  const typicalGap = gaps[Math.floor(gaps.length / 2)] ?? 0
  const gapLimit = Math.max((metric.cadenceSeconds ?? 0) * 1000, typicalGap) * 3
  const actual: Array<{ x: number; y: number | null }> = []
  metric.points.forEach((point, index) => {
    const x = Date.parse(point.time)
    const previous = metric.points[index - 1]
    if (previous && gapLimit && x - Date.parse(previous.time) > gapLimit) actual.push({ x: x - 1, y: null })
    actual.push({ x, y: point.value })
  })
  const data = {
    datasets: [
      { label: 'Факт: среднее интервала', data: actual, borderColor: '#1570ef', backgroundColor: '#1570ef18', fill: true, pointRadius: 2, borderWidth: 2 },
      { label: 'Линейный прогноз', data: forecast.length ? [{ x: Date.parse(metric.lastAt!), y: metric.lastValue! }, ...forecast.map(p => ({ x: Date.parse(p.time), y: p.value }))] : [], borderColor: '#7f56d9', borderDash: [6, 4], pointRadius: 2, borderWidth: 2 },
      { label: 'Нижняя оценка разброса', data: forecast.map(p => ({ x: Date.parse(p.time), y: p.lower })), borderColor: '#c4b5fd', borderWidth: 1, pointRadius: 0 },
      { label: 'Верхняя оценка разброса', data: forecast.map(p => ({ x: Date.parse(p.time), y: p.upper })), borderColor: '#c4b5fd', backgroundColor: '#8b5cf618', fill: '-1', borderWidth: 1, pointRadius: 0 },
    ],
  }
  const options: ChartOptions<'line'> = {
    responsive: true, maintainAspectRatio: false, animation: false, spanGaps: false,
    interaction: { mode: 'nearest', intersect: false },
    scales: {
      x: { type: 'linear', ticks: { maxTicksLimit: 7, maxRotation: 0, callback: value => new Date(Number(value)).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) } },
      y: { title: { display: !!metric.unit, text: metric.unit }, ticks: { callback: value => format(Number(value)) } },
    },
    plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: {
      title: items => items[0] ? new Date(items[0].parsed.x!).toLocaleString('ru-RU') : '',
      label: item => `${item.dataset.label}: ${format(item.parsed.y!)} ${metric.unit}`,
    } } },
  }
  if (!metric.points.length) return <p className="mqtt-analysis-note">За выбранный период нет обычных показаний для этого ряда.</p>
  return <><div className="mqtt-analysis-chart"><Line options={options} data={data} plugins={[threshold]} role="img" aria-label={`${metric.label}: фактическая история и линейный прогноз`} /></div>
    <p className="mqtt-analysis-note">История — средние значения интервалов. Прогноз — экстраполяция последнего непрерывного участка, до {format(metric.forecast.horizonMinutes)} мин.
      Диапазон вокруг прогноза оценивает разброс остатков модели, не является гарантией или вероятностью аварии. Времена — получение сервером.</p></>
}
