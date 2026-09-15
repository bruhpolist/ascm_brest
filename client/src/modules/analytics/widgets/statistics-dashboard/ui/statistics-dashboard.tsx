import { Brain, Download, RotateCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../../../features/auth/model/use-auth'
import { connectRealtime } from '../../../../../shared/api/http'
import { getLatestAiAnalysis, runAiAnalysis } from '../api/ai-analysis'
import type { AnalyticsPageConfig } from '../../../model/analytics-config'
import type { AiAnalysisRecord, AiStatisticsAnalysis, StatisticsTabId } from '../model/statistics-data'
import { statisticsTabs } from '../model/statistics-data'
import { exportStatisticsOverview } from '../lib/statistics-export'
import { AnalyticsConfiguredPage } from './analytics-configured-page'
import { LoadForecastTab } from './load-forecast/load-forecast-tab'
import { RepairsTab } from './repairs/repairs-tab'
import { RisksTab } from './risks/risks-tab'
import { StatisticsOverview } from './statistics-overview'
import { StatisticsTabs } from './statistics-tabs'
import { TelemetryTab } from './telemetry/telemetry-tab'
import { WeatherTab } from './weather/weather-tab'
import { WarningsTab } from './warnings/warnings-tab'

type StatisticsDashboardProps = {
  pages?: AnalyticsPageConfig[]
  visibleTabs?: StatisticsTabId[]
}

export function StatisticsDashboard({ pages, visibleTabs }: StatisticsDashboardProps) {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const availableTabs = visibleTabs?.length
    ? statisticsTabs.filter((tab) => visibleTabs.includes(tab.id))
    : statisticsTabs
  const fallbackTab = availableTabs[0]?.id ?? 'overview'
  const activeTab = availableTabs.some((tab) => tab.id === searchParams.get('tab'))
    ? searchParams.get('tab') as StatisticsTabId
    : fallbackTab
  const [analysisRecord, setAnalysisRecord] = useState<AiAnalysisRecord | null>(null)
  const [analysisError, setAnalysisError] = useState('')
  const [isAnalyzing, setAnalyzing] = useState(false)
  const currentTab = availableTabs.find((tab) => tab.id === activeTab) ?? availableTabs[0] ?? statisticsTabs[0]
  const configuredPage = pages?.find((page) => page.tabId === activeTab)
  const analysis = analysisRecord?.status === 'completed' ? analysisRecord.responsePayload : null
  const isAdmin = user?.position === 'Администратор'

  const loadLatestAnalysis = useCallback(() => {
    return getLatestAiAnalysis()
      .then(setAnalysisRecord)
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    void loadLatestAnalysis()
  }, [loadLatestAnalysis])

  useEffect(() => connectRealtime((event) => {
    if (event.type === 'statistics-ai-analysis:changed') {
      void loadLatestAnalysis()
    }
  }), [loadLatestAnalysis])

  function handleTabChange(tabId: StatisticsTabId) {
    setSearchParams((currentParams) => {
      const nextParams = new URLSearchParams(currentParams)
      nextParams.set('tab', tabId)
      nextParams.delete('action')
      return nextParams
    })
  }

  async function handleRunAnalysis() {
    setAnalysisError('')
    setAnalyzing(true)

    try {
      const nextAnalysis = await runAiAnalysis()
      setAnalysisRecord(nextAnalysis)
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : 'Не удалось выполнить ИИ-анализ')
      void loadLatestAnalysis()
    } finally {
      setAnalyzing(false)
    }
  }

  function handleExport() {
    exportStatisticsOverview('csv')
  }

  const overviewActions = (
    <>
      <button className="statistics-button statistics-button--secondary" onClick={handleExport} type="button">
        <Download aria-hidden="true" size={16} strokeWidth={2} />
        <span>Экспорт CSV</span>
      </button>
      {isAdmin ? (
        <button className="statistics-button statistics-button--primary" disabled={isAnalyzing} onClick={handleRunAnalysis} type="button">
          {isAnalyzing ? <RotateCw aria-hidden="true" className="statistics-ai-spin" size={16} strokeWidth={2} /> : <Brain aria-hidden="true" size={16} strokeWidth={2} />}
          <span>{isAnalyzing ? 'Анализ...' : 'Анализировать'}</span>
        </button>
      ) : null}
    </>
  )

  return (
    <div className="statistics-dashboard">
      {isAnalyzing ? (
        <div className="statistics-ai-overlay" role="status">
          <div className="statistics-ai-overlay__panel">
            <RotateCw aria-hidden="true" className="statistics-ai-spin" size={28} strokeWidth={2} />
            <strong>Выполняем ИИ-анализ статистики</strong>
            <span>Загружаем ежедневные отчеты за последние 30 дней и ждем ответ OpenRouter.</span>
          </div>
        </div>
      ) : null}

      <StatisticsTabs activeTab={activeTab} onTabChange={handleTabChange} tabs={availableTabs} />
      {analysisError ? <p className="statistics-ai-error">{analysisError}</p> : null}

      {configuredPage ? (
        <AnalyticsConfiguredPage
          actions={overviewActions}
          analysis={analysis as AiStatisticsAnalysis | null}
          analysisCompletedAt={analysisRecord?.completedAt}
          key={`${activeTab}:${configuredPage.id}`}
          page={configuredPage}
          periodEnd={analysisRecord?.periodEnd}
        />
      ) : activeTab === 'overview' ? (
        <StatisticsOverview
          actions={overviewActions}
          analysis={analysis as AiStatisticsAnalysis | null}
          analysisCompletedAt={analysisRecord?.completedAt}
          key={activeTab}
          periodEnd={analysisRecord?.periodEnd}
        />
      ) : activeTab === 'load-forecast' ? (
        <LoadForecastTab
          actions={overviewActions}
          analysis={analysis}
          analysisCompletedAt={analysisRecord?.completedAt}
          key={activeTab}
          periodEnd={analysisRecord?.periodEnd}
        />
      ) : activeTab === 'risks' ? (
        <RisksTab analysis={analysis} key={activeTab} />
      ) : activeTab === 'repairs' ? (
        <RepairsTab analysis={analysis} key={activeTab} />
      ) : activeTab === 'telemetry' ? (
        <TelemetryTab key={activeTab} />
      ) : activeTab === 'weather' ? (
        <WeatherTab analysis={analysis} key={activeTab} />
      ) : activeTab === 'warnings' ? (
        <WarningsTab key={activeTab} />
      ) : (
        <section className="statistics-tab-placeholder motion-section" key={activeTab}>
          <h1>{currentTab.label}</h1>
          <p>Раздел будет отображаться здесь после подключения соответствующей аналитики.</p>
        </section>
      )}
    </div>
  )
}
