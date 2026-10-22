import { Activity, CloudLightning, CloudRain, Droplets, Sparkles, ThermometerSun, Wind } from 'lucide-react'
import type { LocationWeather } from '../model/use-location-weather'
import type { MqttMetricAnalysis, SavedAiReport } from '../model/types'
import { MetricLinks } from './ai-report-view'

const factorDefinitions = [
  { key: 'temperature', title: 'Температура', icon: ThermometerSun, value: (w: LocationWeather) => `${w.temperature} °C` },
  { key: 'humidity', title: 'Влажность', icon: Droplets, value: (w: LocationWeather) => `${w.humidity}%` },
  { key: 'wind', title: 'Ветер', icon: Wind, value: (w: LocationWeather) => `${w.windSpeed} м/с` },
  { key: 'precipitation', title: 'Осадки', icon: CloudRain, value: (w: LocationWeather) => `${w.precipitation} мм` },
  { key: 'storm', title: 'Гроза', icon: CloudLightning, value: (w: LocationWeather) => w.thunderstorm ? 'Указана в метеоданных' : 'Не указана в метеоданных' },
] as const
export function MqttWeatherImpact({ weather, report, metrics, mode }: { weather: LocationWeather; report: SavedAiReport | null; metrics: MqttMetricAnalysis[]; mode: 'system' | 'factors' }) {
  const impact = report?.result.weatherImpact
  const source = report?.result.weatherSource
  const outdated = !!report?.outdated || !!source && source.time !== weather.time
  if (mode === 'system') return <section className="weather-system-impact mqtt-weather-impact" aria-label="Влияние на систему">
    <h2><Sparkles size={20} />Влияние на систему</h2>
    <p className="mqtt-analysis-note">{impact ? impact.summary : 'ИИ сопоставит погодные условия со всеми доступными показателями, состояниями и историей MQTT. Запустите анализ ниже с учётом погоды.'}</p>
    {outdated && impact && <p className="mqtt-ai-outdated">Контекст изменился после анализа. Показана оценка от {new Date(report!.createdAt).toLocaleString('ru-RU')}.</p>}
    {source && impact && <p className="mqtt-analysis-note">{source.coLocated ? 'Место установки подтверждено пользователем; условия размещения приборов требуют уточнения.' : 'Совпадение мест не подтверждено: влияние рассматривается условно.'}</p>}
    <div className="weather-system-impact__list">{impact ? impact.systemImpacts.map((item, index) => <article className={`weather-impact-card weather-impact-card--${item.severity === 'critical' ? 'orange' : 'blue'}`} key={index}>
      <h3><Activity size={20} />{item.title}</h3><p>{item.evidence}</p><p><strong>Проверка:</strong> {item.action}</p><MetricLinks ids={item.metricIds} metrics={metrics} />
    </article>) : ['Гидравлические показания', 'Измерения и связь', 'Электропитание'].map(title => <article className="weather-impact-card weather-impact-card--blue" key={title}><h3><Activity size={20} />{title}</h3><p>Ожидается ИИ-анализ погодного контекста и фактической телеметрии.</p></article>)}</div>
  </section>
  return <section className="weather-factor-analysis mqtt-weather-impact"><h2><Sparkles size={20} />Анализ влияния погодных факторов</h2>
    <p className="mqtt-analysis-note">Пять погодных факторов и возможные пути влияния на стенд. Оценка ИИ не заменяет проверку условий на месте.</p>
    <div className="weather-factor-analysis__list">{factorDefinitions.map(({ key, title, icon: Icon, value }) => {
      const factor = impact?.factors.find(f => f.factor === key)
      const tone = factor?.severity === 'critical' ? 'red' : factor?.severity === 'warning' ? 'orange' : 'yellow'
      return <article className="weather-factor-row" key={key}><div className="weather-factor-row__main"><span className={`weather-factor-row__icon weather-factor-row__icon--${tone}`}><Icon size={22} /></span>
        <div><h3>{title}<span>{value(weather)}</span></h3><p>{factor?.assessment ?? 'Для оценки влияния выполните ИИ-анализ с погодными данными.'}</p>
          {factor && <><p><strong>Что проверить:</strong> {factor.action}</p><MetricLinks ids={factor.metricIds} metrics={metrics} /></>}
        </div></div><span className={`weather-factor-row__badge weather-factor-row__badge--${tone}`}>{!factor ? 'Ожидает анализа' : factor.severity === 'critical' ? 'Приоритет проверки' : factor.severity === 'warning' ? 'Требует внимания' : 'Наблюдение'}</span></article>
    })}</div>
    {impact?.limitations.length ? <details className="mqtt-ai-details"><summary>Условия и ограничения погодного анализа</summary><ul className="mqtt-analysis-list">{impact.limitations.map((text, i) => <li key={i}>{text}</li>)}</ul></details> : null}
  </section>
}
