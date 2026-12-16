import { Brain, Download, RotateCw, LayoutTemplate, CalendarClock } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../../../features/auth/model/use-auth'
import { connectRealtime } from '../../../../../shared/api/http'
import {
  getAiStatus,
  getLatestAiAnalysis,
  runAiAnalysis,
  type AiStatus,
} from '../api/ai-analysis'
import type { AnalyticsPageConfig } from '../../../model/analytics-config'
import type {
  AiAnalysisRecord,
  AiStatisticsAnalysis,
  StatisticsTabId,
} from '../model/statistics-data'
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
import { TransportTab } from './transport/transport-tab'
import { WarningsTab } from './warnings/warnings-tab'

type StatisticsDashboardProps = {
  pages?: AnalyticsPageConfig[]
  visibleTabs?: StatisticsTabId[]
}

export function StatisticsDashboard({
  pages,
  visibleTabs,
}: StatisticsDashboardProps) {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const allTabs = [...statisticsTabs, ...(pages ?? []).filter((page) => page.tabId.startsWith('custom-')).map((page) => ({ id: page.tabId, label: page.title, icon: LayoutTemplate }))]
  const availableTabs = visibleTabs?.length
    ? allTabs.filter((tab) => visibleTabs.includes(tab.id))
    : allTabs
  const fallbackTab = availableTabs[0]?.id ?? 'overview'
  const activeTab = availableTabs.some(
    (tab) => tab.id === searchParams.get('tab'),
  )
    ? (searchParams.get('tab') as StatisticsTabId)
    : fallbackTab
  const [analysisRecord, setAnalysisRecord] = useState<AiAnalysisRecord | null>(
    null,
  )
  const [analysisError, setAnalysisError] = useState('')
  const [isSubmitting, setSubmitting] = useState(false)
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null)
  const isAnalyzing =
    isSubmitting ||
    aiStatus?.job?.status === 'queued' ||
    aiStatus?.job?.status === 'running'
  const currentTab =
    availableTabs.find((tab) => tab.id === activeTab) ??
    availableTabs[0] ??
    statisticsTabs[0]
  const configuredPage = pages?.find((page) => page.tabId === activeTab)
  const analysis =
    analysisRecord?.status === 'completed'
      ? analysisRecord.responsePayload
      : null
  const isAdmin = user?.position === 'Администратор'

  const loadLatestAnalysis = useCallback(() => {
    return Promise.allSettled([
      getLatestAiAnalysis().then((record) => setAnalysisRecord(record)),
      getAiStatus().then((status) => setAiStatus(status)),
    ])
  }, [setAnalysisRecord, setAiStatus])

  useEffect(() => {
    void loadLatestAnalysis()
  }, [loadLatestAnalysis])

  useEffect(() => {
    const timer = window.setInterval(
      () => {
        void getAiStatus()
          .then((status) => setAiStatus(status))
          .catch(() => undefined)
      },
      isAnalyzing ? 5_000 : 30_000,
    )
    return () => window.clearInterval(timer)
  }, [isAnalyzing])

  useEffect(() => {
    if (aiStatus?.job?.status === 'completed') {
      void getLatestAiAnalysis()
        .then((record) => setAnalysisRecord(record))
        .catch(() => undefined)
    }
  }, [aiStatus?.job?.id, aiStatus?.job?.status])

  useEffect(
    () =>
      connectRealtime((event) => {
        if (event.type === 'statistics-ai-analysis:changed') {
          void loadLatestAnalysis()
        }
      }),
    [loadLatestAnalysis],
  )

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
    setSubmitting(true)

    try {
      const { job } = await runAiAnalysis()
      setAiStatus((current) =>
        current
          ? { ...current, job }
          : {
              job,
              configured: true,
              schedule: {
                enabled: false,
                nextRunAt: '',
                timezone: 'Europe/Minsk',
                hours: [],
              },
            },
      )
    } catch (error) {
      setAnalysisError(
        error instanceof Error
          ? error.message
          : 'Не удалось выполнить ИИ-анализ',
      )
      void loadLatestAnalysis()
    } finally {
      setSubmitting(false)
    }
  }

  function handleExport() {
    exportStatisticsOverview('csv', analysis)
  }

  const overviewActions = (
    <>
      <button
        className="statistics-button statistics-button--secondary"
        onClick={handleExport}
        type="button"
      >
        <Download aria-hidden="true" size={16} strokeWidth={2} />
        <span>Экспорт CSV</span>
      </button>
      {isAdmin ? (
        <button
          className="statistics-button statistics-button--primary"
          disabled={isAnalyzing}
          onClick={handleRunAnalysis}
          type="button"
        >
          {isAnalyzing ? (
            <RotateCw
              aria-hidden="true"
              className="statistics-ai-spin"
              size={16}
              strokeWidth={2}
            />
          ) : (
            <Brain aria-hidden="true" size={16} strokeWidth={2} />
          )}
          <span>{isAnalyzing ? 'Анализ...' : 'Анализировать'}</span>
        </button>
      ) : null}
    </>
  )

  return (
    <div className="statistics-dashboard">
      {isAnalyzing ? (
        <div className="statistics-ai-background-status" role="status">
          <RotateCw
            aria-hidden="true"
            className="statistics-ai-spin"
            size={18}
            strokeWidth={2}
          />
          <strong>Выполняем ИИ-анализ статистики</strong>
          <span>
            Можно продолжать работу. Готовый отчёт появится автоматически.
          </span>
        </div>
      ) : null}

      <StatisticsTabs
        activeTab={activeTab}
        onTabChange={handleTabChange}
        tabs={availableTabs}
      />
      {aiStatus && !aiStatus.configured ? (
        <p className="statistics-ai-error">
          ИИ-анализ не настроен: задайте Cloudflare или OpenRouter на сервере.
        </p>
      ) : null}
      {aiStatus?.job?.status === 'failed' ? (
        <p className="statistics-ai-error" role="alert">
          Последний анализ не выполнен: {aiStatus.job.errorMessage}. Можно
          запустить повторно.
        </p>
      ) : null}
      {analysis?.dataQuality?.map((item, index) => item.code === 'source-report-age' ? (
        <div key={index} className="statistics-source-age" role="status">
          <CalendarClock size={20} aria-hidden="true" />
          <div><strong>{isAnalyzing ? 'Выполняется новый анализ. Показан предыдущий результат.' : aiStatus?.job?.status === 'failed' ? 'Показан предыдущий успешный анализ.' : 'ИИ-анализ завершён. Используются отчётные показания.'}</strong><p>{item.message}</p></div>
        </div>
      ) : <p key={index} className={item.level === 'warning' ? 'statistics-ai-error' : 'analytics-section-description'}>{item.message}</p>)}
      {analysisError ? (
        <p className="statistics-ai-error">{analysisError}</p>
      ) : null}
      {analysis?.status === 'fallback' ? (
        <p className="statistics-ai-error">
          Сохранённый отчёт рассчитан локальными правилами и не является ответом
          ИИ. Запустите новый анализ.
        </p>
      ) : null}

      {activeTab === 'transport' ? (
        <TransportTab />
      ) : configuredPage ? (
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
        <section
          className="statistics-tab-placeholder motion-section"
          key={activeTab}
        >
          <h1>{currentTab.label}</h1>
          <p>
            Раздел будет отображаться здесь после подключения соответствующей
            аналитики.
          </p>
        </section>
      )}
    </div>
  )
}
