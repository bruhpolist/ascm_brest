import type { AiReport } from '../model/types'

export function AiSummary({ report }: { report: AiReport }) {
  // Old reports remain readable without rewriting saved AI conclusions.
  const sections = report.summarySections?.length ? report.summarySections
    : [...new Intl.Segmenter('ru', { granularity: 'sentence' }).segment(report.summary)]
      .map(({ segment }, index) => {
        const colon = segment.indexOf(':')
        return colon > 0 && colon < 90
          ? { title: segment.slice(0, colon).trim(), text: segment.slice(colon + 1).trim() }
          : { title: `Вывод ${index + 1}`, text: segment.trim() }
      }).filter(item => item.text)
  return <ul className="mqtt-ai-summary" aria-label="Основные выводы диагностики">{sections.map((item, index) =>
    <li key={index}><strong>{item.title}:</strong> {item.text}</li>)}</ul>
}
