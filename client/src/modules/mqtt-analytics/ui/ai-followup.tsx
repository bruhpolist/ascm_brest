import type { AiReport } from '../model/types'
export function AiFollowup({ report }: { report: AiReport }) {
  return <section className="mqtt-analysis-panel"><h2>План дальнейшего наблюдения</h2>
    {report.recommendations.length ? <div className="mqtt-ai-followup">{report.recommendations.map((text, i) => <article key={i}><span>{i + 1}</span><p>{text}</p></article>)}</div>
      : <p className="mqtt-analysis-note">Отдельных рекомендаций по дальнейшему наблюдению в отчёте нет.</p>}
  </section>
}
