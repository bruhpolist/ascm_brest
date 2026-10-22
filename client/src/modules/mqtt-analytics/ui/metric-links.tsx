import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { MqttMetricAnalysis } from '../model/types'

export function MetricLinks({ ids, metrics }: { ids: string[]; metrics: MqttMetricAnalysis[] }) {
  return <div className="mqtt-ai-metric-links">{ids.map(id => {
    const metric = metrics.find(m => `${m.topic}/${m.key}` === id)
    return metric && <Link key={id} title={metric.topic} to={`/mqtt-telemetry/devices/${encodeURIComponent(metric.topic)}`}>{metric.label}<ArrowUpRight size={12} /></Link>
  })}</div>
}
