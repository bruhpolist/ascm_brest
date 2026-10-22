import { useState } from 'react'
import { AlertTriangle, ArrowUpRight, CheckCheck, ClipboardList, ShieldQuestion, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CustomSelect } from '../../../shared/ui/custom-select'
import type { AiReport, AiSeverity, MqttMetricAnalysis, AiFinding } from '../model/types'

const levels: Record<AiSeverity, string> = { critical: 'Приоритет 1 · критическое', warning: 'Приоритет 2 · проверить', info: 'Наблюдение' }
const statusLabels = { critical: 'Критическое', attention: 'Проверить', observing: 'Наблюдение', no_data: 'Нет данных' }
export function MetricLinks({ ids, metrics }: { ids: string[]; metrics: MqttMetricAnalysis[] }) {
  return <div className="mqtt-ai-metric-links">{ids.map(id => {
    const metric = metrics.find(m => `${m.topic}/${m.key}` === id)
    return metric && <Link key={id} title={metric.topic} to={`/mqtt-telemetry/devices/${encodeURIComponent(metric.topic)}`}>{metric.label}<ArrowUpRight size={12} /></Link>
  })}</div>
}
export function AiReportView({ report, metrics }: { report: AiReport; metrics: MqttMetricAnalysis[] }) {
  const [severity, setSeverity] = useState('all')
  const findings: AiFinding[] = report.findings ?? report.warnings.map(w => ({ title: w.text, severity: w.severity, metricIds: w.metricId ? [w.metricId] : [], evidence: [], possibleCauses: [], actions: [], verification: '' }))
  const counts = { critical: findings.filter(f => f.severity === 'critical').length, warning: findings.filter(f => f.severity === 'warning').length }
  const visible = findings.filter(f => severity === 'all' || f.severity === severity).sort((a, b) => ['critical', 'warning', 'info'].indexOf(a.severity) - ['critical', 'warning', 'info'].indexOf(b.severity))
  return <div className="mqtt-ai-report">
    <div className="mqtt-analysis-insight"><Sparkles size={22} /><p>{report.summary}</p></div>
    <div className="mqtt-ai-overview"><span><strong>{report.metricAssessments?.filter(m => m.origin !== 'rules').length ?? '—'}</strong> показателей оценил ИИ</span><span><strong>{counts.critical}</strong> критических выводов</span><span><strong>{counts.warning}</strong> требуют проверки</span><span><strong>{report.forecasts?.filter(f => f.status === 'available').length ?? 0}</strong> прогнозов ИИ</span></div>
    <div className="mqtt-analysis-heading"><h3><ClipboardList size={18} />Диагностика и действия</h3><CustomSelect label="Приоритет" value={severity} onChange={setSeverity} options={[{ value: 'all', label: 'Все выводы' }, { value: 'critical', label: 'Критические' }, { value: 'warning', label: 'Требуют проверки' }, { value: 'info', label: 'Наблюдения' }]} /></div>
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
    {report.recommendations.length > 0 && <section><h3>План дальнейшего наблюдения</h3><div className="mqtt-ai-followup">{report.recommendations.map((text, i) => <article key={i}><span>{i + 1}</span><p>{text}</p></article>)}</div></section>}
    {report.metricAssessments?.length ? <details className="mqtt-ai-details"><summary>Разбор всех показателей · {report.metricAssessments.length}</summary><div className="mqtt-ai-coverage">{report.metricAssessments.map(item => {
      const metric = metrics.find(m => `${m.topic}/${m.key}` === item.metricId)
      return <article key={item.metricId}><div><strong>{metric?.label ?? 'Показатель'}</strong><small>{metric?.topic.split('/').at(-1)}</small><span className={`mqtt-ai-badge mqtt-ai-badge--${item.status === 'critical' ? 'critical' : item.status === 'attention' ? 'warning' : 'info'}`}>{statusLabels[item.status]}</span>{item.origin === 'rules' && <small>Автоматическая проверка</small>}</div><p>{item.assessment}</p></article>
    })}</div></details> : null}
    {!!report.validationNotes?.length && <details className="mqtt-ai-details"><summary>Что не удалось оценить · {report.validationNotes.length}</summary><ul className="mqtt-analysis-list">{report.validationNotes.map((text, i) => <li key={i}>{text}</li>)}</ul></details>}
    {report.limitations.length > 0 && <details className="mqtt-ai-details"><summary>Ограничения и условия анализа · {report.limitations.length}</summary><ul className="mqtt-analysis-list">{report.limitations.map((text, i) => <li key={i}>{text}</li>)}</ul></details>}
  </div>
}
