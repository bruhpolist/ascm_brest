import type { ReactNode } from 'react'
import type { AiReport, MqttMetricAnalysis } from '../model/types'
const statusLabels = { critical: 'Критическое', attention: 'Проверить', observing: 'Наблюдение', no_data: 'Нет данных' }
export function AiReportDetails({ report, metrics, children }: { report: AiReport; metrics: MqttMetricAnalysis[]; children: ReactNode }) {
  return <section className="mqtt-analysis-panel mqtt-ai-report-details" aria-label="Подробности отчёта">
    {report.metricAssessments?.length ? <details className="mqtt-ai-details"><summary>Разбор всех показателей · {report.metricAssessments.length}</summary><div className="mqtt-ai-coverage">{report.metricAssessments.map(item => {
      const metric = metrics.find(m => `${m.topic}/${m.key}` === item.metricId)
      return <article key={item.metricId}><div><strong>{metric?.label ?? 'Показатель'}</strong><small>{metric?.topic.split('/').at(-1)}</small><span className={`mqtt-ai-badge mqtt-ai-badge--${item.status === 'critical' ? 'critical' : item.status === 'attention' ? 'warning' : 'info'}`}>{statusLabels[item.status]}</span>{item.origin === 'rules' && <small>Автоматическая проверка</small>}</div><p>{item.assessment}</p></article>
    })}</div></details> : null}
    {!!report.validationNotes?.length && <details className="mqtt-ai-details"><summary>Что не удалось оценить · {report.validationNotes.length}</summary><ul className="mqtt-analysis-list">{report.validationNotes.map((text, i) => <li key={i}>{text}</li>)}</ul></details>}
    {report.limitations.length > 0 && <details className="mqtt-ai-details"><summary>Ограничения и условия анализа · {report.limitations.length}</summary><ul className="mqtt-analysis-list">{report.limitations.map((text, i) => <li key={i}>{text}</li>)}</ul></details>}
    {children}
  </section>
}
