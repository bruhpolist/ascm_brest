import type { ReactNode } from 'react'
import type { AiReport, MqttMetricAnalysis } from '../model/types'
import { AiSummary } from './ai-summary'
import { AiWarnings } from './ai-warnings'
import { AiFollowup } from './ai-followup'
import { AiReportDetails } from './ai-report-details'

export function AiReportView({ report, metrics, intro, footer }: { report: AiReport; metrics: MqttMetricAnalysis[]; intro: ReactNode; footer: ReactNode }) {
  const findings = report.findings ?? report.warnings
  return <>
    <section className="mqtt-analysis-panel mqtt-ai-system-diagnostics">
      {intro}
      <AiSummary report={report} />
      <div className="mqtt-ai-overview">
        <span><strong>{report.metricAssessments?.filter(m => m.origin !== 'rules').length ?? '—'}</strong> показателей оценил ИИ</span>
        <span><strong>{findings.filter(f => f.severity === 'critical').length}</strong> критических выводов</span>
        <span><strong>{findings.filter(f => f.severity === 'warning').length}</strong> требуют проверки</span>
        <span><strong>{report.forecasts?.filter(f => f.status === 'available').length ?? 0}</strong> прогнозов ИИ</span>
      </div>
    </section>
    <AiWarnings report={report} metrics={metrics} />
    <AiFollowup report={report} />
    <AiReportDetails report={report} metrics={metrics}>{footer}</AiReportDetails>
  </>
}
