import { useState } from 'react'
import { AlertTriangle, CheckCheck, ClipboardList, ShieldQuestion } from 'lucide-react'
import { CustomSelect } from '../../../shared/ui/custom-select'
import type { AiReport, AiFinding, AiSeverity, MqttMetricAnalysis } from '../model/types'
import { MetricLinks } from './metric-links'

const levels: Record<AiSeverity, string> = { critical: 'Приоритет 1 · критическое', warning: 'Приоритет 2 · проверить', info: 'Наблюдение' }
export function AiWarnings({ report, metrics }: { report: AiReport; metrics: MqttMetricAnalysis[] }) {
  const [severity, setSeverity] = useState('all')
  const findings: AiFinding[] = report.findings ?? report.warnings.map(w => ({ title: w.text, severity: w.severity, metricIds: w.metricId ? [w.metricId] : [], evidence: [], possibleCauses: [], actions: [], verification: '' }))
  const visible = findings.filter(f => severity === 'all' || f.severity === severity).sort((a, b) => ['critical', 'warning', 'info'].indexOf(a.severity) - ['critical', 'warning', 'info'].indexOf(b.severity))
  return <section className="mqtt-analysis-panel mqtt-ai-warnings">
    <div className="mqtt-analysis-heading"><h2><ClipboardList size={18} />Предупреждения</h2><CustomSelect label="Приоритет" value={severity} onChange={setSeverity} options={[{ value: 'all', label: 'Все выводы' }, { value: 'critical', label: 'Критические' }, { value: 'warning', label: 'Требуют проверки' }, { value: 'info', label: 'Наблюдения' }]} /></div>
    <div className="mqtt-ai-findings">{visible.map((finding, index) => <details className={`mqtt-ai-finding mqtt-ai-finding--${finding.severity}`} key={`${finding.title}/${index}`} open={index === 0 && finding.severity === 'critical' ? true : undefined}>
      <summary><span className={`mqtt-ai-badge mqtt-ai-badge--${finding.severity}`}><AlertTriangle size={13} />{levels[finding.severity]}</span><strong>{finding.title}</strong>{finding.origin === 'rules' && <span className="mqtt-analysis-note">Проверка по порогу · не вывод ИИ</span>}</summary><div className="mqtt-ai-finding__links"><MetricLinks ids={finding.metricIds} metrics={metrics} /></div>
      <div className="mqtt-ai-finding__body">
        {finding.evidence.length > 0 && <div><h4>Что видно по данным</h4><ul>{finding.evidence.map((text, i) => <li key={i}>{text}</li>)}</ul></div>}
        {finding.possibleCauses.length > 0 && <div className="mqtt-ai-hypotheses"><h4><ShieldQuestion size={15} />Возможные причины</h4><ul>{finding.possibleCauses.map((text, i) => <li key={i}>{text}</li>)}</ul></div>}
        {finding.actions.length > 0 && <div><h4>Что проверить</h4><ol className="mqtt-ai-actions">{finding.actions.map((text, i) => <li key={i}><span>{i + 1}</span>{text}</li>)}</ol></div>}
      </div>
      {finding.verification && <footer><CheckCheck size={17} /><div><strong>Как проверить результат</strong><p>{finding.verification}</p></div></footer>}
    </details>)}</div>
    {!visible.length && <p className="mqtt-analysis-note">Нет выводов выбранного приоритета.</p>}
  </section>
}
