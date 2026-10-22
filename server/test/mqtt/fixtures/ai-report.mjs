export function extendedReport(metrics, weather = false) {
  return {
    version: 2, summary: 'По доступным показателям требуется проверка источников и наблюдение тренда.', warnings: [],
    recommendations: ['Сверить условия установки приборов с документацией.'], limitations: ['Время физического измерения не передано.'],
    findings: metrics.filter(m=>m.warnings?.some(w=>w.code==='threshold'&&w.severity==='critical')).map(m=>({
      title:'Настроенный критический порог достигнут', severity:'critical',metricIds:[`${m.topic}/${m.key}`],
      evidence:['Сработало сравнение с настроенным критическим порогом.'],possibleCauses:[],actions:['Сверить состояние с первоисточником.'],verification:'Проверить последующие обычные публикации.'
    })),
    metricAssessments: metrics.map(m => ({ metricId: `${m.topic}/${m.key}`, status: m.warnings?.some(w=>w.code==='threshold'&&w.severity==='critical') ? 'critical' : m.sampleCount ? 'observing' : 'no_data', assessment: 'Показатель включён в анализ; вывод ограничен доступными данными.' })),
    forecasts: metrics.filter(m => !m.discrete).map(m => ({ metricId: `${m.topic}/${m.key}`, status: 'unavailable', reason: 'Тестовый ответ не содержит достаточного основания для отдельного прогноза.', points: [], assumptions: [] })),
    weatherImpact: weather ? {
      summary: 'Погода рассматривается как условный контекст.',
      systemImpacts: [{ title: 'Условия измерения', severity: 'info', evidence: 'Местоположение приборов не подтверждено.', action: 'Уточнить условия размещения.', metricIds: [] }],
      factors: ['temperature', 'humidity', 'wind', 'precipitation', 'storm'].map(factor => ({ factor, severity: 'info', assessment: 'Доступны текущие метеоданные без общей истории.', action: 'Сверить условия на месте.', metricIds: [] })), limitations: ['Нет общей истории погоды и MQTT.'],
    } : null,
  }
}
