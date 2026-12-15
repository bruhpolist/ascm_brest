import './report-analytics.css'
import { displayNumber, type DeviceAssessment } from '../../model/report-analytics'

export function DeviceAnalysis({ assessment }: { assessment?: DeviceAssessment }) {
  if (!assessment || assessment.source !== 'ai') return <p>ИИ-анализ этого прибора ещё не выполнен.</p>
  return <div className="device-ai-analysis">
    <strong>Оценка ИИ: {assessment.assessment}</strong>
    <p>Индекс риска: {assessment.riskIndex == null ? 'Нет оценки' : `${assessment.riskIndex}/100`}</p>
    {assessment.factors.length > 0 && <p>Факторы: {assessment.factors.join('; ')}</p>}
    <p>Прогноз на сутки ({assessment.forecast.source === 'report-trend' ? 'тренд отчётов' : 'ИИ'}): мощность {displayNumber(assessment.forecast.powerDay, ' МВт')}; температура {displayNumber(assessment.forecast.temperatureDay, '°C')}.</p>
    <p>{assessment.forecast.explanation || 'Прогноз является оценкой по истории отчётов.'}</p>
    <ul>{assessment.recommendations.map((item, index) => <li key={index}>{item}</li>)}</ul>
  </div>
}
